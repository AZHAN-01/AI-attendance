const Student = require('../models/Student');
const Class = require('../models/Class');

const addStudent = async (req, res) => {
  const { rollNo, name, classId, faceData } = req.body;

  try {
    const studentExists = await Student.findOne({ where: { rollNo } });

    if (studentExists) {
      return res.status(400).json({ message: 'Student already exists' });
    }

    const imageUrls = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    // faceData is handled by the model's getter/setter (JSON.stringify/parse)
    const student = await Student.create({
      rollNo,
      name,
      classId,
      faceData: JSON.parse(faceData), 
      imageUrls,
    });

    res.status(201).json(student);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

const getStudents = async (req, res) => {
  try {
    const students = await Student.findAll({
      attributes: ['id', 'name', 'rollNo', 'semester', 'faceData', 'suspendedUntil', 'createdAt'],
      order: [['createdAt', 'DESC']],
    });
    res.json(students);
  } catch (error) {
    console.error('getStudents error:', error);
    res.status(500).json({ message: error.message });
  }
};

const getStudentsByClass = async (req, res) => {
  try {
    const students = await Student.findAll({ where: { classId: req.params.classId } });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const Attendance = require('../models/Attendance');
    const StudentSubject = require('../models/StudentSubject');
    const LeaveRequest = require('../models/LeaveRequest');
    const User = require('../models/User');

    // Delete all related records first to avoid foreign key constraint errors
    await Attendance.destroy({ where: { studentId: student.id } });
    await StudentSubject.destroy({ where: { studentId: student.id } });
    await LeaveRequest.destroy({ where: { studentId: student.id } });

    // Delete the student record
    await student.destroy();

    // If student has an associated User account, delete it so they can't login
    if (student.userId) {
      await User.destroy({ where: { id: student.userId } });
    }

    console.log(`[Admin] Deleted student ${student.name} (${student.rollNo}) and all related data.`);
    res.json({ message: 'Student and all associated data removed successfully' });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Get all face data for duplicate check during registration
const getAllFaceData = async (req, res) => {
  try {
    const students = await Student.findAll({
      attributes: ['id', 'name', 'rollNo', 'faceData']
    });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const suspendStudent = async (req, res) => {
  const { id } = req.params;
  const { days } = req.body; // 1 to 7

  if (!days || days < 1 || days > 7) {
    return res.status(400).json({ message: 'Suspension days must be between 1 and 7' });
  }

  try {
    const student = await Student.findByPk(id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const suspendedUntil = new Date();
    suspendedUntil.setDate(suspendedUntil.getDate() + parseInt(days));
    
    student.suspendedUntil = suspendedUntil.toISOString().split('T')[0];
    await student.save();

    res.json({ message: `Student suspended until ${student.suspendedUntil}`, suspendedUntil: student.suspendedUntil });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const unsuspendStudent = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    student.suspendedUntil = null;
    await student.save();

    res.json({ message: 'Student unsuspended successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getStudentById = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json(student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  addStudent,
  getStudents,
  getStudentsByClass,
  deleteStudent,
  getAllFaceData,
  suspendStudent,
  getStudentById,
  unsuspendStudent,
};
