const router = require('express').Router();
const { createExam, getStudentExams, getTeacherExams, getExamById, getMcqsForExam, getInvigilatorAssignedExams, deleteExam, getExamScores } = require('../controllers/examController');
const authMiddleware = require('../middleware/authMiddleware');

// Invigilator routes
router.post('/', authMiddleware, createExam);
router.get('/teacher', authMiddleware, getTeacherExams);
router.get('/assigned', authMiddleware, getInvigilatorAssignedExams);
router.get('/:id/scores', authMiddleware, getExamScores);
router.delete('/:id', authMiddleware, deleteExam);

// Student routes
router.get('/', authMiddleware, getStudentExams);
router.get('/:id', authMiddleware, getExamById);

// MCQ routes
router.get('/:id/mcqs', authMiddleware, getMcqsForExam);

module.exports = router;
