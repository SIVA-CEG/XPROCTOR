const db = require('../db');

// For Invigilator: Create a new MCQ for an exam
exports.createMcq = async (req, res) => {
    const { examId } = req.params;
    const { question_text, options, correct_answer } = req.body;

    // Basic validation
    if (!question_text || !options || !Array.isArray(options) || options.length < 2 || correct_answer === undefined) {
        return res.status(400).json({ message: 'Invalid input. Please provide question, at least two options, and a correct answer.' });
    }

    try {
        const { rows } = await db.query(
            'INSERT INTO mcq_questions (exam_id, question_text, options, correct_answer) VALUES ($1, $2, $3, $4) RETURNING *',
            [examId, question_text, options, correct_answer]
        );
        res.status(201).json(rows[0]);
    } catch (error) {
        console.error('Error creating MCQ:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// For Student: Get MCQs for an exam (without correct answers)
exports.getMcqsForStudent = async (req, res) => {
    const { examId } = req.params;
    try {
        const { rows } = await db.query(
            'SELECT id, exam_id, question_text, options FROM mcq_questions WHERE exam_id = $1 ORDER BY id',
            [examId]
        );
        res.status(200).json(rows);
    } catch (error) {
        console.error('Error fetching MCQs for student:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// For Submission: Grade student answers and return the score
exports.submitMcqs = async (req, res) => {
    const { examId } = req.params;
    const { answers } = req.body; // Expected format: [{ questionId: 1, selectedAnswer: 0 }, ...]

    if (!answers || !Array.isArray(answers)) {
        return res.status(400).json({ message: 'Invalid submission format.' });
    }

    try {
        const { rows: correctAnswers } = await db.query(
            'SELECT id, correct_answer FROM mcq_questions WHERE exam_id = $1',
            [examId]
        );

        let score = 0;
        const totalQuestions = correctAnswers.length;

        const answerMap = new Map(correctAnswers.map(q => [q.id, q.correct_answer]));

        answers.forEach(studentAnswer => {
            const correctAnswerIndex = answerMap.get(studentAnswer.questionId);
            if (correctAnswerIndex !== undefined && correctAnswerIndex === studentAnswer.selectedAnswer) {
                score++;
            }
        });

        res.status(200).json({
            message: 'Submission successful!',
            score,
            totalQuestions
        });

    } catch (error) {
        console.error('Error submitting MCQs:', error);
        res.status(500).json({ message: 'Server error' });
    }
};