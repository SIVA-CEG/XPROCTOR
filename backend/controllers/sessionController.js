const db = require('../db');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Create a new session record
const createSession = async (req, res) => {
  const userId = req.user.id;
  const userAgent = req.get('User-Agent');
  const ipAddress = req.ip || req.connection.remoteAddress;

  try {
    // Check for existing active sessions
    const existingSession = await db.query(
      'SELECT id FROM user_sessions WHERE user_id = $1 AND is_active = true',
      [userId]
    );

    if (existingSession.rows.length > 0) {
      // Deactivate existing sessions
      await db.query(
        'UPDATE user_sessions SET is_active = false WHERE user_id = $1',
        [userId]
      );
    }

    // Create new session
    const result = await db.query(
      `INSERT INTO user_sessions (user_id, user_agent, ip_address, login_time, last_activity)
       VALUES ($1, $2, $3, NOW(), NOW())
       RETURNING id, login_time, last_activity`,
      [userId, userAgent, ipAddress]
    );

    const session = result.rows[0];
    res.json({
      success: true,
      message: 'Session created successfully',
      session: {
        id: session.id,
        login_time: session.login_time,
        last_activity: session.last_activity
      }
    });
  } catch (err) {
    console.error('Create Session Error:', err.message);
    res.status(500).json({ success: false, message: 'Error creating session.', error: err.message });
  }
};

// Update session activity
const updateSessionActivity = async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      `UPDATE user_sessions
       SET last_activity = NOW()
       WHERE user_id = $1 AND is_active = true
       RETURNING id, last_activity`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No active session found.' });
    }

    res.json({
      success: true,
      message: 'Session activity updated',
      last_activity: result.rows[0].last_activity
    });
  } catch (err) {
    console.error('Update Session Activity Error:', err.message);
    res.status(500).json({ success: false, message: 'Error updating session activity.', error: err.message });
  }
};

// Get user sessions
const getUserSessions = async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      `SELECT id, user_agent, ip_address, login_time, last_activity, is_active
       FROM user_sessions
       WHERE user_id = $1
       ORDER BY login_time DESC
       LIMIT 10`,
      [userId]
    );

    res.json({
      success: true,
      sessions: result.rows
    });
  } catch (err) {
    console.error('Get User Sessions Error:', err.message);
    res.status(500).json({ success: false, message: 'Error fetching user sessions.', error: err.message });
  }
};

// Terminate a specific session
const terminateSession = async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user.id;

  try {
    const result = await db.query(
      'UPDATE user_sessions SET is_active = false WHERE id = $1 AND user_id = $2 RETURNING id',
      [sessionId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Session not found or already terminated.' });
    }

    res.json({ success: true, message: 'Session terminated successfully.' });
  } catch (err) {
    console.error('Terminate Session Error:', err.message);
    res.status(500).json({ success: false, message: 'Error terminating session.', error: err.message });
  }
};

// Terminate all sessions except current
const terminateAllSessions = async (req, res) => {
  const userId = req.user.id;

  try {
    await db.query(
      'UPDATE user_sessions SET is_active = false WHERE user_id = $1 AND is_active = true',
      [userId]
    );

    res.json({ success: true, message: 'All sessions terminated successfully.' });
  } catch (err) {
    console.error('Terminate All Sessions Error:', err.message);
    res.status(500).json({ success: false, message: 'Error terminating sessions.', error: err.message });
  }
};

// Get session statistics
const getSessionStats = async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      `SELECT
        COUNT(*) as total_sessions,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_sessions,
        MAX(last_activity) as last_activity,
        MIN(login_time) as first_login
       FROM user_sessions
       WHERE user_id = $1`,
      [userId]
    );

    const stats = result.rows[0];
    res.json({
      success: true,
      stats: {
        total_sessions: parseInt(stats.total_sessions),
        active_sessions: parseInt(stats.active_sessions),
        last_activity: stats.last_activity,
        first_login: stats.first_login
      }
    });
  } catch (err) {
    console.error('Get Session Stats Error:', err.message);
    res.status(500).json({ success: false, message: 'Error fetching session statistics.', error: err.message });
  }
};

module.exports = {
  createSession,
  updateSessionActivity,
  getUserSessions,
  terminateSession,
  terminateAllSessions,
  getSessionStats
};
