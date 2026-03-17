const db = require('../db');

// Create a new exam with questions and assign it to students
const createExam = async (req, res) => {
  if (req.user.role !== 'invigilator') {
    return res.status(403).json({ success: false, message: 'Forbidden: Only invigilators can create exams.' });
  }

  // 1. Destructure 'mcqs' from the request body
  const { title, description, duration, questions, mcqs, studentEmails } = req.body;
  const invigilatorId = req.user.id;
  
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // Insert exam metadata
    const examResult = await client.query(
      'INSERT INTO exams (title, description, duration, created_by) VALUES ($1, $2, $3, $4) RETURNING *',
      [title, description, duration, invigilatorId]
    );
    const exam = examResult.rows[0];

    // Insert coding questions for the exam
    if (questions && questions.length > 0) {
      for (const q of questions) {
        await client.query(
          `INSERT INTO questions (exam_id, title, description, input_format, output_format, constraints, sample_input, sample_output, time_limit)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [exam.id, q.title, q.description, q.inputFormat, q.outputFormat, q.constraints, q.sampleInput, q.sampleOutput, q.timeLimit || 60]
        );
      }
    }

    // 2. *** NEW: Insert MCQs for the exam ***
    if (mcqs && mcqs.length > 0) {
      for (const mcq of mcqs) {
        await client.query(
  `INSERT INTO mcq_questions (exam_id, question_text, options, correct_answer)
   VALUES ($1, $2, $3, $4)`,
  [exam.id, mcq.question_text, mcq.options, mcq.correct_answer]
);
      }
    }

    // Assign the exam to students
    if (studentEmails && studentEmails.length > 0) {
      for (const email of studentEmails) {
        if (email) { // Ensure email is not an empty string
          await client.query(
            'INSERT INTO exam_assignments (exam_id, student_email) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [exam.id, email]
          );
        }
      }
    }

    await client.query('COMMIT');
    // 3. Return the full exam object including the new ID
    res.status(201).json(exam);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create Exam Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to create exam.', error: err.message });
  } finally {
    client.release();
  }
};

// Get all exams assigned to a specific student
const getStudentExams = async (req, res) => {
  const studentEmail = req.user.email;
  try {
    const result = await db.query(
      `SELECT e.id, e.title, e.description, e.duration FROM exams e
       JOIN exam_assignments ea ON e.id = ea.exam_id
       WHERE ea.student_email = $1 ORDER BY e.created_at DESC`,
      [studentEmail]
    );
    // The frontend expects an array directly, not an object
    res.json({ success: true, exams: result.rows });
  } catch (err) {
    console.error('Get Student Exams Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to fetch exams.', error: err.message });
  }
};

// Get all exams created by a specific teacher (invigilator)
const getTeacherExams = async (req, res) => {
    const invigilatorId = req.user.id;
    try {
        const result = await db.query(
            'SELECT id, title, description, duration FROM exams WHERE created_by = $1 ORDER BY created_at DESC',
            [invigilatorId]
        );
        // The frontend expects an array directly
        res.json({ success: true, exams: result.rows });
    } catch (err) {
        console.error('Get Teacher Exams Error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to fetch exams.', error: err.message });
    }
};

// Get a single exam by its ID, including all its questions
const getExamById = async (req, res) => {
  const { id } = req.params;
  try {
    const examRes = await db.query('SELECT * FROM exams WHERE id = $1', [id]);
    if (examRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Exam not found.' });
    }
    const exam = examRes.rows[0];

    // Fetch coding questions
    const questionsRes = await db.query(
      'SELECT * FROM questions WHERE exam_id = $1 ORDER BY id ASC',
      [id]
    );
    exam.questions = questionsRes.rows;

    // Fetch MCQs as well
    const mcqsRes = await db.query(
      'SELECT * FROM mcq_questions WHERE exam_id = $1 ORDER BY id ASC',
      [id]
    );
    exam.mcqs = mcqsRes.rows;


    res.json({ success: true, exam });
  } catch (err) {
    console.error('Get Exam By ID Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to fetch exam details.', error: err.message });
  }
};

// *** NEW FUNCTION TO GET ONLY MCQS FOR AN EXAM ***
const getMcqsForExam = async (req, res) => {
    const { id } = req.params;
    try {
        const mcqsRes = await db.query(
            'SELECT * FROM mcq_questions WHERE exam_id = $1 ORDER BY id ASC',
            [id]
        );
        // The frontend expects a direct array
        res.json(mcqsRes.rows);
    } catch (err) {
        console.error('Get MCQs for Exam Error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to fetch MCQs.', error: err.message });
    }
};

// Get all exams created by invigilator that have been assigned to students
const getInvigilatorAssignedExams = async (req, res) => {
    const invigilatorId = req.user.id;
    try {
        const result = await db.query(
            `SELECT DISTINCT e.id, e.title, e.description, e.duration, e.created_at,
                    COUNT(ea.student_email) as assigned_students
             FROM exams e
             LEFT JOIN exam_assignments ea ON e.id = ea.exam_id
             WHERE e.created_by = $1
             GROUP BY e.id, e.title, e.description, e.duration, e.created_at
             ORDER BY e.created_at DESC`,
            [invigilatorId]
        );
        res.json({ success: true, exams: result.rows });
    } catch (err) {
        console.error('Get Invigilator Assigned Exams Error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to fetch assigned exams.', error: err.message });
    }
};

// Get student scores for an exam (only by the invigilator who created it)
const getExamScores = async (req, res) => {
    const { id } = req.params;
    const invigilatorId = req.user.id;

    if (req.user.role !== 'invigilator') {
        return res.status(403).json({ success: false, message: 'Forbidden: Only invigilators can view exam scores.' });
    }

    try {
        // Check if the exam exists and belongs to the invigilator
        const examCheck = await db.query(
            'SELECT id FROM exams WHERE id = $1 AND created_by = $2',
            [id, invigilatorId]
        );

        if (examCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Exam not found or you do not have permission to view scores.' });
        }

        // Get all students assigned to this exam with their scores
        const result = await db.query(
            `SELECT
                u.id,
                u.name,
                u.email,
                COALESCE(coding_scores.total_score, 0) as coding_score,
                COALESCE(mcq_scores.total_score, 0) as mcq_score,
                (COALESCE(coding_scores.total_score, 0) + COALESCE(mcq_scores.total_score, 0)) as total_score,
                CASE
                    WHEN coding_scores.total_score IS NOT NULL OR mcq_scores.total_score IS NOT NULL
                    THEN 'Completed'
                    ELSE 'Not Started'
                END as status
             FROM exam_assignments ea
             JOIN users u ON ea.student_email = u.email
             LEFT JOIN (
                 SELECT
                     s.student_id,
                     SUM(s.score) as total_score
                 FROM submissions s
                 JOIN questions q ON s.question_id = q.id
                 WHERE q.exam_id = $1
                 GROUP BY s.student_id
             ) coding_scores ON u.id = coding_scores.student_id
             LEFT JOIN (
                 SELECT
                     ms.student_id,
                     SUM(CASE WHEN ms.is_correct THEN 1 ELSE 0 END) as total_score
                 FROM mcq_submissions ms
                 JOIN mcq_questions mq ON ms.mcq_id = mq.id
                 WHERE mq.exam_id = $1
                 GROUP BY ms.student_id
             ) mcq_scores ON u.id = mcq_scores.student_id
             WHERE ea.exam_id = $1
             ORDER BY u.name ASC`,
            [id]
        );

        res.json({ success: true, students: result.rows });
    } catch (err) {
        console.error('Get Exam Scores Error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to fetch exam scores.', error: err.message });
    }
};

// Delete an exam (only by the invigilator who created it)
const deleteExam = async (req, res) => {
    const { id } = req.params;
    const invigilatorId = req.user.id;

    if (req.user.role !== 'invigilator') {
        return res.status(403).json({ success: false, message: 'Forbidden: Only invigilators can delete exams.' });
    }

    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        // Check if the exam exists and belongs to the invigilator
        const examCheck = await client.query(
            'SELECT id FROM exams WHERE id = $1 AND created_by = $2',
            [id, invigilatorId]
        );

        if (examCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Exam not found or you do not have permission to delete it.' });
        }

        // Delete related records first (due to foreign key constraints)
        await client.query('DELETE FROM exam_assignments WHERE exam_id = $1', [id]);
        await client.query('DELETE FROM questions WHERE exam_id = $1', [id]);
        await client.query('DELETE FROM mcq_questions WHERE exam_id = $1', [id]);

        // Delete the exam itself
        await client.query('DELETE FROM exams WHERE id = $1', [id]);

        await client.query('COMMIT');
        res.json({ success: true, message: 'Exam deleted successfully.' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Delete Exam Error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to delete exam.', error: err.message });
    } finally {
        client.release();
    }
};

module.exports = { createExam, getStudentExams, getTeacherExams, getExamById, getMcqsForExam, getInvigilatorAssignedExams, deleteExam, getExamScores };
