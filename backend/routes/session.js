const router = require('express').Router();
const {
  createSession,
  updateSessionActivity,
  getUserSessions,
  terminateSession,
  terminateAllSessions,
  getSessionStats
} = require('../controllers/sessionController');
const authMiddleware = require('../middleware/authMiddleware');

// All session routes require authentication
router.use(authMiddleware);

// Session management routes
router.post('/create', createSession);
router.put('/activity', updateSessionActivity);
router.get('/', getUserSessions);
router.get('/stats', getSessionStats);
router.delete('/:sessionId', terminateSession);
router.delete('/', terminateAllSessions);

module.exports = router;
