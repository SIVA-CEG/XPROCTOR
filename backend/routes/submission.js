const express = require('express');
const router = express.Router();
const { runCode, submitCode } = require('../controllers/submissionController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/run', authMiddleware, runCode);
router.post('/submit', authMiddleware, submitCode);

module.exports = router;