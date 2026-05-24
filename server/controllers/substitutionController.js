const { Op } = require('sequelize');
const Schedule = require('../models/Schedule');
const TeacherSubject = require('../models/TeacherSubject');
const Subject = require('../models/Subject');
const User = require('../models/User');

const checkAbsentTeachers = async () => {
  console.log(`[${new Date().toLocaleTimeString()}] AI SUB-SYSTEM: Scanning for teacher presence...`);
  try {
    const now = new Date();
    const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
    const currentTime = now.toTimeString().split(' ')[0]; // HH:MM:SS

    // 1. Find schedules that should be active right now
    const activeSchedules = await Schedule.findAll({
      where: {
        [Op.or]: [
          { dayOfWeek: currentDay },
          { dayOfWeek: 'Everyday' }
        ],
        startTime: { [Op.lte]: currentTime },
        endTime: { [Op.gte]: currentTime }
      },
      include: [{ model: Subject }]
    });

    if (activeSchedules.length === 0) return;

    for (const schedule of activeSchedules) {
      // 2. Check if any teacher has activated attendance for this subject
      const attendanceActive = await TeacherSubject.findOne({
        where: { subjectId: schedule.subjectId, isAttendanceActive: true }
      });

      if (!attendanceActive) {
        console.warn(`[AI ALERT] Teacher for "${schedule.Subject.name}" is absent or hasn't started attendance.`);
        
        // 3. Find Available Substitutes
        // First, get all teachers who are currently busy with their own scheduled classes
        const busySchedules = await Schedule.findAll({
          where: {
            [Op.or]: [
              { dayOfWeek: currentDay },
              { dayOfWeek: 'Everyday' }
            ],
            startTime: { [Op.lte]: currentTime },
            endTime: { [Op.gte]: currentTime }
          },
          include: [{
            model: Subject,
            include: [{ model: TeacherSubject, attributes: ['teacherId'] }]
          }]
        });

        const busyTeacherIds = new Set();
        busySchedules.forEach(s => {
          s.Subject.TeacherSubjects.forEach(ts => busyTeacherIds.add(ts.teacherId));
        });

        // Find teachers NOT in the busy set
        const substitutes = await User.findAll({
          where: {
            role: 'Teacher',
            id: { [Op.notIn]: Array.from(busyTeacherIds).length > 0 ? Array.from(busyTeacherIds) : [0] }
          },
          attributes: ['id', 'name', 'email']
        });

        if (substitutes.length > 0) {
          console.log(`[AI SUGGESTION] Recommended substitutes for ${schedule.Subject.name}:`);
          substitutes.forEach(t => console.log(` - ${t.name} (${t.email})`));
          // Note: In production, this would trigger an email to the HOD and a notification to the substitute.
        } else {
          console.log(`[AI ALERT] No substitutes available for ${schedule.Subject.name} right now.`);
        }
      }
    }
  } catch (error) {
    console.error('AI Substitution Error:', error);
  }
};

module.exports = { checkAbsentTeachers };
