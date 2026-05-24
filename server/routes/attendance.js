const express = require('express');
const router = express.Router();
const { 
  markAttendance, getAttendanceReport, getAttendanceStats, 
  getStudentAttendance, getStudentRecentLog, sendAlerts,
  getTeacherDashboardStats 
} = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');

router.post('/mark', protect, markAttendance);
router.post('/send-alerts', protect, sendAlerts);
router.get('/report', protect, getAttendanceReport);
router.get('/stats', protect, getAttendanceStats);
router.get('/teacher/stats/:teacherId', protect, getTeacherDashboardStats);
router.get('/student/:studentId', protect, getStudentAttendance);
router.get('/student/:studentId/log', protect, getStudentRecentLog);

module.exports = router;
