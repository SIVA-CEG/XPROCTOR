const router = require('express').Router();
const { registerUser, loginUser, setupTwoFactor, verifyTwoFactor, disableTwoFactor, loginWithTwoFactor } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/login-2fa', loginWithTwoFactor);

// 2FA routes (require authentication)
router.post('/2fa/setup', authMiddleware, setupTwoFactor);
router.post('/2fa/verify', authMiddleware, verifyTwoFactor);
router.post('/2fa/disable', authMiddleware, disableTwoFactor);

module.exports = router;
