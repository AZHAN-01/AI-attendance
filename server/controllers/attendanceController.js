const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Class = require('../models/Class');
const StudentSubject = require('../models/StudentSubject');
const User = require('../models/User');
const TeacherSubject = require('../models/TeacherSubject');
const { sequelize } = require('../config/db');
const { sendLowAttendanceEmail } = require('../services/mailService');

const markAttendance = async (req, res) => {
  const { studentId, subjectId, date, time, latitude, longitude } = req.body;

  try {
    // Verify student is enrolled in this subject
    const enrolled = await StudentSubject.findOne({ where: { studentId, subjectId } });
    if (!enrolled) {
      return res.status(400).json({ message: 'You are not enrolled in this subject. Add it first.' });
    }

    // Check if student is suspended
    const student = await Student.findByPk(studentId);
    if (student && student.suspendedUntil) {
      const todayDate = new Date().toISOString().split('T')[0];
      if (todayDate <= student.suspendedUntil) {
        return res.status(403).json({ 
          message: `You are suspended until ${student.suspendedUntil} and cannot mark attendance.` 
        });
      }
    }

    // Check if attendance is active for this subject (at least one teacher has enabled it)
    const activeStatus = await TeacherSubject.findOne({
      where: { subjectId, isAttendanceActive: true }
    });
    if (!activeStatus) {
      return res.status(400).json({ message: 'Attendance marking is currently closed for this subject. Ask your teacher.' });
    }

    // Check if already marked for this subject today
    const existing = await Attendance.findOne({
      where: { studentId, date, subjectId }
    });

    if (existing) {
      return res.status(400).json({ message: 'Attendance already marked for this subject today' });
    }

    const attendance = await Attendance.create({
      studentId,
      subjectId,
      date,
      time,
      latitude: latitude || null,
      longitude: longitude || null,
      status: 'Present',
    });

    res.status(201).json(attendance);
  } catch (error) {
    console.error('Attendance Marking Error:', error);
    res.status(500).json({ message: 'Database error: ' + error.message });
  }
};

// Get attendance for a specific student grouped by ENROLLED subjects only
const getStudentAttendance = async (req, res) => {
  const { studentId } = req.params;

  try {
    const student = await Student.findByPk(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Get only enrolled subjects
    const enrollments = await StudentSubject.findAll({
      where: { studentId },
      include: [{ model: Subject }]
    });

    const subjects = enrollments.map(e => e.Subject);

    // Get attendance counts per subject
    const subjectStats = await Promise.all(subjects.map(async (subject) => {
      const attended = await Attendance.count({
        where: { studentId, subjectId: subject.id, status: 'Present' }
      });

      // Count total classes (unique dates where any attendance was marked for this subject)
      const totalClasses = await Attendance.count({
        where: { subjectId: subject.id },
        col: 'date',
        distinct: true,
      });

      return {
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        attended,
        totalClasses: totalClasses || 0,
        percentage: totalClasses > 0 ? Math.round((attended / totalClasses) * 100) : 0,
      };
    }));

    // Calculate overall
    const totalAttended = subjectStats.reduce((sum, s) => sum + s.attended, 0);
    const totalAll = subjectStats.reduce((sum, s) => sum + s.totalClasses, 0);
    const overallPercentage = totalAll > 0 ? Math.round((totalAttended / totalAll) * 100) : 0;

    res.json({
      student: { name: student.name, rollNo: student.rollNo, semester: student.semester },
      subjects: subjectStats,
      overall: { attended: totalAttended, total: totalAll, percentage: overallPercentage },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

const getAttendanceReport = async (req, res) => {
  const { subjectId, date, studentId } = req.query;
  const where = {};
  if (subjectId) where.subjectId = subjectId;
  if (date) where.date = date;
  if (studentId) where.studentId = studentId;

  try {
    const report = await Attendance.findAll({
      where,
      include: [
        { model: Student, attributes: ['name', 'rollNo'] },
        { model: Subject, attributes: ['name', 'code'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAttendanceStats = async (req, res) => {
  try {
    const totalStudents = await Student.count();
    const today = new Date().toISOString().split('T')[0];

    const presentToday = await Attendance.count({
      where: { date: today, status: 'Present' },
      col: 'studentId',
      distinct: true,
    });
    const absentToday = totalStudents - presentToday;

    // Last 7 days trend
    const trend = await Attendance.findAll({
      attributes: [
        'date',
        [sequelize.fn('COUNT', sequelize.fn('DISTINCT', sequelize.col('studentId'))), 'count']
      ],
      group: ['date'],
      order: [['date', 'DESC']],
      limit: 7,
      raw: true
    });

    const formattedTrend = trend.map(t => ({ _id: t.date, count: parseInt(t.count) }));

    res.json({
      totalStudents,
      presentToday,
      absentToday,
      trend: formattedTrend
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// Get recent attendance log for a student
const getStudentRecentLog = async (req, res) => {
  const { studentId } = req.params;

  try {
    const logs = await Attendance.findAll({
      where: { studentId },
      include: [{ model: Subject, attributes: ['name', 'code'] }],
      order: [['createdAt', 'DESC']],
      limit: 20,
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const runLowAttendanceAlertsInternal = async (force = false) => {
  const students = await Student.findAll();
  let sentCount = 0;
  let failCount = 0;

  for (const student of students) {
    // Prevent daily spam during automated runs (7 days cooldown)
    if (!force && student.lastAlertedAt) {
      const lastAlerted = new Date(student.lastAlertedAt);
      const daysSinceAlert = (new Date() - lastAlerted) / (1000 * 60 * 60 * 24);
      if (daysSinceAlert < 7) {
        continue; // Skip student if they were alerted recently
      }
    }

    // Calculate attendance for this student
    const enrollments = await StudentSubject.findAll({
      where: { studentId: student.id },
      include: [{ model: Subject }]
    });

    const subjects = enrollments.map(e => e.Subject);
    
    let totalAttended = 0;
    let totalClasses = 0;

    for (const subject of subjects) {
      const attended = await Attendance.count({
        where: { studentId: student.id, subjectId: subject.id, status: 'Present' }
      });

      const subjectTotal = await Attendance.count({
        where: { subjectId: subject.id },
        col: 'date',
        distinct: true,
      });

      totalAttended += attended;
      totalClasses += subjectTotal;
    }

    const percentage = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0;

    if (percentage < 75 && totalClasses > 0) {
      // Get student's user record for real email
      let user;
      if (student.userId) {
        user = await User.findByPk(student.userId);
      } else {
        // Fallback for old records
        const autoEmail = `${student.rollNo.toLowerCase().replace(/\s+/g, '')}@student.attendance.local`;
        user = await User.findOne({ where: { email: autoEmail } });
      }
      
      if (user && user.email) {
        const success = await sendLowAttendanceEmail(user.email, student.name, percentage);
        if (success) {
          sentCount++;
          // Update last alerted timestamp
          student.lastAlertedAt = new Date();
          await student.save();
        } else {
          failCount++;
        }
      }
    }
  }

  return { sentCount, failCount };
};

const sendAlerts = async (req, res) => {
  if (req.user.role === 'Student') {
    return res.status(403).json({ message: 'Access denied: Students cannot send alerts' });
  }
  try {
    // Teachers/Admins manually triggering it will bypass the cooldown (force = true)
    const { sentCount, failCount } = await runLowAttendanceAlertsInternal(true);
    res.json({ message: `Alerts processed. Sent: ${sentCount}, Failed: ${failCount}` });
  } catch (error) {
    console.error('Error sending manually triggered alerts:', error);
    res.status(500).json({ message: error.message });
  }
};

const getTeacherDashboardStats = async (req, res) => {
  const { teacherId } = req.params;
  const today = new Date().toISOString().split('T')[0];

  try {
    const assignments = await TeacherSubject.findAll({
      where: { teacherId },
      include: [{ 
        model: Subject,
        include: [{ model: Class, attributes: ['className', 'section'] }]
      }]
    });

    const subjectStats = await Promise.all(assignments.map(async (assignment) => {
      const subject = assignment.Subject;
      if (!subject) return null;
      
      const totalEnrolled = await StudentSubject.count({
        where: { subjectId: subject.id }
      });

      const presentToday = await Attendance.count({
        where: { 
          subjectId: subject.id, 
          date: today,
          status: 'Present'
        }
      });

      const absentToday = totalEnrolled - presentToday;

      return {
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        className: subject.Class?.className,
        section: subject.Class?.section,
        totalEnrolled,
        presentToday,
        absentToday: Math.max(0, absentToday)
      };
    }));

    res.json(subjectStats.filter(s => s !== null));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  markAttendance,
  getStudentAttendance,
  getAttendanceReport,
  getAttendanceStats,
  getStudentRecentLog,
  sendAlerts,
  runLowAttendanceAlertsInternal,
  getTeacherDashboardStats,
};
