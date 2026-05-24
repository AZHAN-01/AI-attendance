const express = require('express'); // Re-saving to restart server
const cors = require('cors');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');

// Load environment variables
dotenv.config();

// Import models to ensure tables are created
require('./models/StudentSubject');
require('./models/TeacherSubject');
require('./models/LeaveRequest');
require('./models/Attendance');
require('./models/Schedule');

// Connect to Database (MySQL via Sequelize)
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static('uploads'));

// Request Logger
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/students', require('./routes/students'));
app.use('/api/classes', require('./routes/classes'));
app.use('/api/subjects', require('./routes/subjects'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/leaves', require('./routes/leaves'));
app.use('/api/schedules', require('./routes/schedules'));

const { runCleanupTasks } = require('./controllers/leaveController');
const { checkAbsentTeachers } = require('./controllers/substitutionController');
const { runLowAttendanceAlertsInternal } = require('./controllers/attendanceController');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  
  // Run cleanup every 12 hours
  setInterval(runCleanupTasks, 12 * 60 * 60 * 1000);
  // Also run once on startup
  runCleanupTasks();

  // 7th Feature: AI Substitution Sub-system (Run every 5 minutes)
  setInterval(checkAbsentTeachers, 5 * 60 * 1000);
  checkAbsentTeachers();

  // Automated Low Attendance Check: Run every 24 hours
  setInterval(async () => {
    try {
      console.log('[Scheduler] Running automated low attendance checks...');
      const result = await runLowAttendanceAlertsInternal(false); // force = false to respect cooldown
      console.log(`[Scheduler] Low attendance alerts processed. Sent: ${result.sentCount}, Failed: ${result.failCount}`);
    } catch (err) {
      console.error('[Scheduler] Error running automated low attendance alerts:', err);
    }
  }, 24 * 60 * 60 * 1000);

  // Run once on startup (delayed to allow database sync to complete first)
  setTimeout(async () => {
    try {
      console.log('[Startup] Running initial low attendance checks...');
      const result = await runLowAttendanceAlertsInternal(false);
      console.log(`[Startup] Low attendance alerts processed. Sent: ${result.sentCount}, Failed: ${result.failCount}`);
    } catch (err) {
      console.error('[Startup] Error running startup low attendance alerts:', err);
    }
  }, 5000);
});
