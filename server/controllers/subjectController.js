const Subject = require('../models/Subject');
const Class = require('../models/Class');
const StudentSubject = require('../models/StudentSubject');
const Student = require('../models/Student');
const TeacherSubject = require('../models/TeacherSubject');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Schedule = require('../models/Schedule');

const createSubject = async (req, res) => {
  const { name, code, semester, startTime, endTime } = req.body;
  console.log('Attempting to create subject:', { name, code, semester, startTime, endTime });
  try {
    // Auto-find or create the semester class entry
    let [semClass, created] = await Class.findOrCreate({
      where: { className: semester },
      defaults: { className: semester, section: 'All' }
    });
    
    if (created) console.log('Created new semester class:', semester);

    const subject = await Subject.create({ name, code, classId: semClass.id });
    
    // Create Schedule if times are provided
    if (startTime && endTime) {
      await Schedule.create({
        subjectId: subject.id,
        dayOfWeek: 'Everyday',
        startTime,
        endTime
      });
      console.log('Schedule created for subject:', subject.id);
    }

    console.log('Subject created successfully:', subject.id);
    res.status(201).json(subject);
  } catch (error) {
    console.error('Create Subject Error:', error);
    res.status(500).json({ message: error.message });
  }
};

const getSubjects = async (req, res) => {
  try {
    const subjects = await Subject.findAll({
      include: [
        { model: Class, attributes: ['className', 'section'] },
        { model: Schedule }
      ]
    });
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSubjectsBySemester = async (req, res) => {
  try {
    const semesterClass = await Class.findAll({
      where: { className: req.params.semester }
    });
    if (semesterClass.length === 0) return res.json([]);

    const classIds = semesterClass.map(c => c.id);
    const subjects = await Subject.findAll({
      where: { classId: classIds },
      include: [
        { model: Class, attributes: ['className', 'section'] },
        { model: Schedule },
        { 
          model: TeacherSubject, 
          attributes: ['isAttendanceActive'],
          include: [{ model: User, attributes: ['name'] }]
        }
      ]
    });

    const formattedSubjects = subjects.map(s => {
      const subject = s.toJSON();
      const teacherName = subject.TeacherSubjects?.[0]?.User?.name || 'TBA';
      return { ...subject, teacherName };
    });

    res.json(formattedSubjects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteSubject = async (req, res) => {
  const { id } = req.params;
  console.log('Received delete request for subject ID:', id);
  try {
    const subject = await Subject.findByPk(id);
    if (!subject) {
      console.log('Subject not found for deletion:', id);
      return res.status(404).json({ message: 'Subject not found' });
    }

    // Since we added onDelete: 'CASCADE' to associations, 
    // destroying the subject will remove related attendance, student-subjects, and teacher-subjects.
    await subject.destroy();
    
    console.log('Subject deleted successfully from DB:', id);
    res.json({ message: 'Subject and all related data removed' });
  } catch (error) {
    console.error('Delete Subject Controller Error:', error);
    res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

// ===== Student enrollment endpoints =====

// Enroll student in a subject
const enrollSubject = async (req, res) => {
  const { studentId, subjectId } = req.body;
  try {
    const existing = await StudentSubject.findOne({ where: { studentId, subjectId } });
    if (existing) {
      return res.status(400).json({ message: 'Already enrolled in this subject' });
    }
    const enrollment = await StudentSubject.create({ studentId, subjectId });
    res.status(201).json(enrollment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Unenroll student from a subject
const unenrollSubject = async (req, res) => {
  const { studentId, subjectId } = req.body;
  try {
    const enrollment = await StudentSubject.findOne({ where: { studentId, subjectId } });
    if (enrollment) {
      await enrollment.destroy();
      res.json({ message: 'Unenrolled successfully' });
    } else {
      res.status(404).json({ message: 'Enrollment not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get subjects a student is enrolled in
const getStudentSubjects = async (req, res) => {
  const { studentId } = req.params;
  try {
    const enrollments = await StudentSubject.findAll({
      where: { studentId },
      include: [{ 
        model: Subject,
        include: [
          { model: Class, attributes: ['className', 'section'] },
          { 
            model: TeacherSubject, 
            attributes: ['isAttendanceActive'],
            include: [{ model: User, attributes: ['name'] }]
          }
        ]
      }]
    });
    // Return just the subject data with enrollment id
    const subjects = enrollments.map(e => {
      const subject = e.Subject.toJSON();
      // Attendance is active if ANY assigned teacher has turned it on
      const isAttendanceActive = subject.TeacherSubjects?.some(ts => ts.isAttendanceActive) || false;
      // Get the name of the first assigned teacher
      const teacherName = subject.TeacherSubjects?.[0]?.User?.name || 'TBA';
      
      return {
        enrollmentId: e.id,
        ...subject,
        isAttendanceActive,
        teacherName
      };
    });
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getEnrolledStudents = async (req, res) => {
  const { subjectId } = req.params;
  try {
    const enrollments = await StudentSubject.findAll({
      where: { subjectId },
      include: [{ model: Student, attributes: ['id', 'name', 'rollNo', 'faceData'] }]
    });
    const students = enrollments.map(e => e.Student);
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ===== Teacher subject assignment =====

const assignTeacherSubject = async (req, res) => {
  const { teacherId, subjectId } = req.body;
  try {
    const existing = await TeacherSubject.findOne({ where: { teacherId, subjectId } });
    if (existing) {
      return res.status(400).json({ message: 'Already assigned to this subject' });
    }
    const assignment = await TeacherSubject.create({ teacherId, subjectId });
    res.status(201).json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const unassignTeacherSubject = async (req, res) => {
  const { teacherId, subjectId } = req.body;
  try {
    const assignment = await TeacherSubject.findOne({ where: { teacherId, subjectId } });
    if (assignment) {
      await assignment.destroy();
      res.json({ message: 'Unassigned successfully' });
    } else {
      res.status(404).json({ message: 'Assignment not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getTeacherSubjects = async (req, res) => {
  const { teacherId } = req.params;
  try {
    const assignments = await TeacherSubject.findAll({
      where: { teacherId },
      include: [{
        model: Subject,
        include: [{ model: Class, attributes: ['className', 'section'] }]
      }]
    });
    const subjects = assignments.map(a => ({
      assignmentId: a.id,
      isAttendanceActive: a.isAttendanceActive,
      ...a.Subject.toJSON()
    }));
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const toggleAttendanceStatus = async (req, res) => {
  const { teacherId, subjectId, isAttendanceActive } = req.body;
  try {
    const assignment = await TeacherSubject.findOne({ where: { teacherId, subjectId } });
    if (!assignment) {
      return res.status(404).json({ message: 'Subject assignment not found' });
    }
    assignment.isAttendanceActive = isAttendanceActive;
    await assignment.save();
    res.json({ message: `Attendance ${isAttendanceActive ? 'enabled' : 'disabled'}`, isAttendanceActive });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createSubject,
  getSubjects,
  getSubjectsBySemester,
  deleteSubject,
  enrollSubject,
  unenrollSubject,
  getStudentSubjects,
  getEnrolledStudents,
  assignTeacherSubject,
  unassignTeacherSubject,
  getTeacherSubjects,
  toggleAttendanceStatus,
};
