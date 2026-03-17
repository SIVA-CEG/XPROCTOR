const db = require('../db');

const logActivity = async (req, res) => {
  const { examId, activity_type } = req.body;
  const studentId = req.user.id;

  if (!examId || !activity_type) {
    return res.status(400).json({ success: false, message: 'Missing required telemetry data.' });
  }

  try {
    const result = await db.query(
      'INSERT INTO telemetry (exam_id, student_id, activity_type, timestamp) VALUES ($1, $2, $3, NOW()) RETURNING *',
      [examId, studentId, activity_type]
    );
    res.status(201).json({ success: true, activity: result.rows[0] });
  } catch (err) {
    console.error('Log Activity Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to log activity.', error: err.message });
  }
};

const getTelemetry = async (req, res) => {
  if (req.user.role !== 'invigilator') {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  const { examId } = req.params;
  try {
    const result = await db.query(
      `SELECT t.*, u.username, u.email FROM telemetry t
       JOIN users u ON t.student_id = u.id
       WHERE t.exam_id = $1 ORDER BY t.timestamp DESC`,
      [examId]
    );
    res.json({ success: true, telemetry: result.rows });
  } catch (err) {
    console.error('Get Telemetry Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to fetch telemetry data.', error: err.message });
  }
};

module.exports = { logActivity, getTelemetry };