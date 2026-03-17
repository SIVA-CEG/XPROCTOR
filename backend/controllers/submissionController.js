const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const db = require('../db');

const tempDir = path.join(__dirname, '..', 'temp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir);
}

const runCode = async (req, res) => {
    const { language, code, testCases = [] } = req.body;
    const uniqueId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const executeTestCases = (executablePath, command, args = []) => {
        if (!testCases || testCases.length === 0) {
            return res.json({ success: true, results: [{ passed: true, message: "Code ran without test cases." }] });
        }
        
        const promises = testCases.map(tc => new Promise((resolve, reject) => {
            const proc = spawn(command, [...args, executablePath].filter(Boolean));
            let output = '';
            let error = '';

            proc.stdin.write(tc.input || '');
            proc.stdin.end();

            proc.stdout.on('data', data => output += data.toString());
            proc.stderr.on('data', data => error += data.toString());

            const timeout = setTimeout(() => {
                proc.kill();
                reject(new Error('Execution timed out after 5 seconds.'));
            }, 5000);

            proc.on('close', code => {
                clearTimeout(timeout);
                if (error) {
                    return resolve({ ...tc, actual: error.trim(), passed: false, error: true });
                }
                const actualOutput = output.trim();
                const expectedOutput = tc.expected ? tc.expected.trim() : '';
                resolve({ ...tc, actual: actualOutput, passed: actualOutput === expectedOutput });
            });
        }));
        
        return Promise.all(promises);
    };

    const cleanup = (files) => files.forEach(file => fs.unlink(file, (err) => {
        if (err) console.error(`Failed to delete temp file: ${file}`, err);
    }));

    if (language === 'c_cpp') {
        const sourcePath = path.join(tempDir, `${uniqueId}.cpp`);
        const exePath = path.join(tempDir, `${uniqueId}.exe`);
        fs.writeFileSync(sourcePath, code);

        exec(`g++ "${sourcePath}" -o "${exePath}"`, async (compileErr) => {
            if (compileErr) {
                cleanup([sourcePath]);
                return res.json({ success: false, error: compileErr.message });
            }
            try {
                const results = await executeTestCases(exePath, exePath);
                res.json({ success: true, results });
            } catch (runErr) {
                res.json({ success: false, error: runErr.message });
            } finally {
                cleanup([sourcePath, exePath]);
            }
        });
    } else if (language === 'python') {
        const filePath = path.join(tempDir, `${uniqueId}.py`);
        fs.writeFileSync(filePath, code);
        try {
            const results = await executeTestCases(filePath, 'python', [filePath]);
            res.json({ success: true, results });
        } catch (runErr) {
            res.json({ success: false, error: runErr.message });
        } finally {
            cleanup([filePath]);
        }
    } else if (language === 'java') {
        const className = `Main_${uniqueId}`;
        const sourcePath = path.join(tempDir, `${className}.java`);
        const classPath = path.join(tempDir, `${className}.class`);
        
        // Ensure the Java class name matches the filename
        const modifiedCode = code.replace(/public\s+class\s+\w+/, `public class ${className}`);
        fs.writeFileSync(sourcePath, modifiedCode);

        exec(`javac "${sourcePath}"`, async (compileErr) => {
            if (compileErr) {
                cleanup([sourcePath]);
                return res.json({ success: false, error: compileErr.message });
            }
            try {
                const results = await executeTestCases(className, 'java', ['-cp', tempDir, className]);
                res.json({ success: true, results });
            } catch (runErr) {
                res.json({ success: false, error: runErr.message });
            } finally {
                cleanup([sourcePath, classPath]);
            }
        });
    } else {
        res.status(400).json({ success: false, error: 'Unsupported language.' });
    }
};

const submitCode = async (req, res) => {
  const { examId, questionId, language, code } = req.body;
  const studentId = req.user.id;
  try {
    await db.query(
      'INSERT INTO submissions (exam_id, question_id, student_id, language, code) VALUES ($1, $2, $3, $4, $5)',
      [examId, questionId, studentId, language, code]
    );
    res.json({ success: true, message: 'Code submitted successfully!' });
  } catch (err) {
    console.error('Submit Code Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to submit code.', error: err.message });
  }
};

module.exports = { runCode, submitCode };