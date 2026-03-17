// const express = require('express');
// const http = require('http');
// const { Server } = require('socket.io');
// const cors = require('cors');
// require('dotenv').config();



// const app = express();
// const server = http.createServer(app);

// // Middleware
// app.use(cors());
// app.use(express.json());

// // API Routes
// app.use('/api/auth', require('./routes/auth'));
// app.use('/api/exams', require('./routes/exams'));
// app.use('/api/submissions', require('./routes/submission'));
// app.use('/api/telemetry', require('./routes/telemetry'));

// // Welcome Route
// app.get('/', (req, res) => {
//   res.send('XProctor API is running...');
// });

// // Socket.IO Setup
// const io = new Server(server, {
//   cors: {
//     origin: 'http://localhost:3000', // Allow connections from React app
//     methods: ['GET', 'POST'],
//   },
// });

// io.on('connection', (socket) => {
//   console.log(`User connected: ${socket.id}`);

//   // Forward proctoring alerts from students to invigilators
//   socket.on('student-telemetry', (data) => {
//     // Broadcast the alert to all connected clients (invigilators)
//     socket.broadcast.emit('proctoring-alert', data);
//   });

//   socket.on('disconnect', () => {
//     console.log(`User disconnected: ${socket.id}`);
//   });
// });

// const PORT = process.env.PORT || 5000;
// server.listen(PORT, () => console.log(`Server is running on port ${PORT}`));

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();

// Import Controllers and Middleware
const authMiddleware = require('./middleware/authMiddleware');
const mcqController = require('./controllers/mcqController');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// API Routes from existing router files
app.use('/api/auth', require('./routes/auth'));
app.use('/api/exams', require('./routes/exams'));
app.use('/api/sessions', require('./routes/session'));
app.use('/api/submissions', require('./routes/submission'));
app.use('/api/telemetry', require('./routes/telemetry'));

// New MCQ Routes
// Invigilator route to create an MCQ for an exam
app.post('/api/exams/:examId/mcqs', authMiddleware, mcqController.createMcq);
// Student route to get all MCQs for an exam
app.get('/api/exams/:examId/mcqs', authMiddleware, mcqController.getMcqsForStudent);
// Student route to submit MCQ answers
app.post('/api/exams/:examId/mcqs/submit', authMiddleware, mcqController.submitMcqs);

// Welcome Route
app.get('/', (req, res) => {
  res.send('XProctor API is running...');
});

// Socket.IO Setup
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000', // Allow connections from React app
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Forward proctoring alerts from students to invigilators
  socket.on('student-telemetry', (data) => {
    // Broadcast the alert to all connected clients (invigilators)
    socket.broadcast.emit('proctoring-alert', data);
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server is running on port ${PORT}`));