const router = require('express').Router();
const { logActivity, getTelemetry } = require('../controllers/telemetryController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/', authMiddleware, logActivity);
router.get('/:examId', authMiddleware, getTelemetry);

module.exports = router;