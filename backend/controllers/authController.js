const db = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
require('dotenv').config();

const registerUser = async (req, res) => {
  const { username, email, password, role } = req.body;

  if (!['student', 'invigilator'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Invalid role specified.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, username, email, role',
      [username, email, hashedPassword, role]
    );
    const user = result.rows[0];

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.status(201).json({ success: true, user, token });
  } catch (err) {
    console.error('Registration Error:', err.message);
    res.status(500).json({ success: false, message: 'Error registering user.', error: err.message });
  }
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await db.query('SELECT * FROM users WHERE email=$1', [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
    // Don't send the password back
    const userPayload = { id: user.id, username: user.username, email: user.email, role: user.role };

    res.json({ success: true, user: userPayload, token });
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error during login.', error: err.message });
  }
};

const setupTwoFactor = async (req, res) => {
  const userId = req.user.id;
  try {
    // Generate a new secret for the user
    const secret = speakeasy.generateSecret({
      name: `XProctor:${req.user.email}`,
      issuer: 'XProctor'
    });

    // Update user with 2FA secret
    await db.query(
      'UPDATE users SET two_factor_secret = $1, two_factor_enabled = $2 WHERE id = $3',
      [secret.base32, false, userId]
    );

    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    res.json({
      success: true,
      message: '2FA setup initiated',
      secret: secret.base32,
      qrCode: qrCodeUrl,
      manualEntry: secret.otpauth_url
    });
  } catch (err) {
    console.error('2FA Setup Error:', err.message);
    res.status(500).json({ success: false, message: 'Error setting up 2FA.', error: err.message });
  }
};

const verifyTwoFactor = async (req, res) => {
  const { token } = req.body;
  const userId = req.user.id;

  try {
    const result = await db.query('SELECT two_factor_secret FROM users WHERE id = $1', [userId]);
    const user = result.rows[0];

    if (!user || !user.two_factor_secret) {
      return res.status(400).json({ success: false, message: '2FA not set up for this user.' });
    }

    const verified = speakeasy.totp.verify({
      secret: user.two_factor_secret,
      encoding: 'base32',
      token: token,
      window: 1 // Allow 1 window (30 seconds) tolerance
    });

    if (verified) {
      // Enable 2FA for the user
      await db.query(
        'UPDATE users SET two_factor_enabled = $1 WHERE id = $2',
        [true, userId]
      );

      res.json({ success: true, message: '2FA enabled successfully.' });
    } else {
      res.status(400).json({ success: false, message: 'Invalid 2FA token.' });
    }
  } catch (err) {
    console.error('2FA Verification Error:', err.message);
    res.status(500).json({ success: false, message: 'Error verifying 2FA.', error: err.message });
  }
};

const disableTwoFactor = async (req, res) => {
  const userId = req.user.id;
  try {
    await db.query(
      'UPDATE users SET two_factor_enabled = $1, two_factor_secret = $2 WHERE id = $3',
      [false, null, userId]
    );

    res.json({ success: true, message: '2FA disabled successfully.' });
  } catch (err) {
    console.error('2FA Disable Error:', err.message);
    res.status(500).json({ success: false, message: 'Error disabling 2FA.', error: err.message });
  }
};

const loginWithTwoFactor = async (req, res) => {
  const { email, password, twoFactorToken } = req.body;
  try {
    const result = await db.query('SELECT * FROM users WHERE email=$1', [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    // Check if user has 2FA enabled
    if (user.two_factor_enabled && user.two_factor_secret) {
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: twoFactorToken,
        window: 1
      });

      if (!verified) {
        return res.status(401).json({ success: false, message: 'Invalid 2FA token.' });
      }
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const userPayload = { id: user.id, username: user.username, email: user.email, role: user.role };

    res.json({ success: true, user: userPayload, token });
  } catch (err) {
    console.error('2FA Login Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error during login.', error: err.message });
  }
};

module.exports = { registerUser, loginUser, setupTwoFactor, verifyTwoFactor, disableTwoFactor, loginWithTwoFactor };
