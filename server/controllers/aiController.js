const { GoogleGenerativeAI } = require("@google/generative-ai");
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Class = require('../models/Class');
const StudentSubject = require('../models/StudentSubject');

const getAIInsights = async (req, res) => {
  const { query, studentId } = req.body;
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  try {
    let context = '';

    if (studentId) {
      // Student-specific insights
      const student = await Student.findByPk(studentId);
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }

      // Get enrolled subjects only
      const enrollments = await StudentSubject.findAll({
        where: { studentId },
        include: [{ model: Subject }]
      });
      const subjects = enrollments.map(e => e.Subject);

      // Get per-subject stats
      const subjectStats = await Promise.all(subjects.map(async (subject) => {
        const attended = await Attendance.count({
          where: { studentId, subjectId: subject.id, status: 'Present' }
        });
        const totalClasses = await Attendance.count({
          where: { subjectId: subject.id },
          col: 'date',
          distinct: true,
        });
        return {
          name: subject.name,
          code: subject.code,
          attended,
          totalClasses,
          percentage: totalClasses > 0 ? Math.round((attended / totalClasses) * 100) : 0,
        };
      }));

      const totalAttended = subjectStats.reduce((sum, s) => sum + s.attended, 0);
      const totalAll = subjectStats.reduce((sum, s) => sum + s.totalClasses, 0);

      context = `
        System: Smart AI Attendance System.
        Student: ${student.name} (Roll No: ${student.rollNo}, Semester: ${student.semester}).
        Date: ${new Date().toISOString().split('T')[0]}.
        
        Subject-wise Attendance:
        ${subjectStats.map(s => `- ${s.name} (${s.code}): ${s.attended}/${s.totalClasses} classes (${s.percentage}%)`).join('\n')}
        
        Overall Attendance: ${totalAttended}/${totalAll} (${totalAll > 0 ? Math.round((totalAttended / totalAll) * 100) : 0}%).
        
        User Query: ${query || 'Analyze my attendance across all subjects. Highlight which subjects need improvement and give me advice.'}
      `;
    } else {
      // Admin/general insights
      const totalStudents = await Student.count();
      const today = new Date().toISOString().split('T')[0];
      const attendanceToday = await Attendance.count({ where: { date: today, status: 'Present' } });

      context = `
        System: Smart AI Attendance System.
        Total Students: ${totalStudents}.
        Date: ${today}.
        Present Today: ${attendanceToday}.
        User Query: ${query || 'Summarize today\'s attendance and identify trends.'}
      `;
    }

    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
    const result = await model.generateContent(context);
    const response = await result.response;
    const text = response.text();

    res.json({ insight: text });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error generating AI insights" });
  }
};

const handleChat = async (req, res) => {
  const { message, history, contextData } = req.body;
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });

  try {
    let extraContext = "";
    
    // 1. Fetch Student Specific Data
    if (contextData.studentId) {
      const enrollments = await StudentSubject.findAll({
        where: { studentId: contextData.studentId },
        include: [{ model: Subject }]
      });
      
      const stats = await Promise.all(enrollments.map(async (e) => {
        const attended = await Attendance.count({
          where: { studentId: contextData.studentId, subjectId: e.Subject.id, status: 'Present' }
        });
        const total = await Attendance.count({
          where: { subjectId: e.Subject.id },
          col: 'date', distinct: true
        });
        return `${e.Subject.name}: ${attended}/${total} classes attended (${total > 0 ? Math.round((attended/total)*100) : 0}%)`;
      }));
      extraContext = stats.length > 0 
        ? `\nOfficial Attendance Records:\n${stats.join('\n')}` 
        : "\nNo attendance records found for this student in the database.";
    } 
    // 2. Fetch Teacher Specific Data
    else if (contextData.role === 'Teacher') {
      const subjects = await Subject.findAll({ where: { teacherId: contextData.userId } });
      const stats = await Promise.all(subjects.map(async (sub) => {
        const present = await Attendance.count({ where: { subjectId: sub.id, status: 'Present' } });
        return `${sub.name}: ${present} total student attendances recorded.`;
      }));
      extraContext = stats.length > 0 
        ? `\nTeacher Subject Stats:\n${stats.join('\n')}` 
        : "\nNo subjects or attendance data found for your account.";
    }

    const chat = model.startChat({
      history: history || [],
    });

    const systemPrompt = `
      You are the "Smart AI Attendance Assistant". 
      STRICT RULES:
      1. ONLY answer based on the "Official Records" provided below.
      2. If the "Official Records" are missing, empty, or don't contain the answer to a specific question, you MUST say: "No record found for this information."
      3. DO NOT guess, DO NOT make up numbers, and DO NOT use outside knowledge about the student's status.
      4. If the user asks about their role or name, use the "User Information" below.
      
      User Information: Name: ${contextData.userName}, Role: ${contextData.role}
      ${extraContext}
      
      User Question: ${message}
    `;

    const result = await chat.sendMessage(systemPrompt);
    const response = await result.response;
    res.json({ reply: response.text() });
  } catch (error) {
    console.error('Chat Error:', error);
    res.status(500).json({ message: 'AI Assistant is busy. Try again later.' });
  }
};

module.exports = { getAIInsights, handleChat };
