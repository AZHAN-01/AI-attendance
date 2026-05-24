const express = require('express');
const router = express.Router();
const { 
  createSubject, getSubjects, getSubjectsBySemester, deleteSubject,
  enrollSubject, unenrollSubject, getStudentSubjects, getEnrolledStudents,
  assignTeacherSubject, unassignTeacherSubject, getTeacherSubjects,
  toggleAttendanceStatus
} = require('../controllers/subjectController');
const { protect, admin } = require('../middleware/auth');

// Admin CRUD
router.route('/')
  .post(protect, admin, createSubject)
  .get(getSubjects);

router.get('/semester/:semester', getSubjectsBySemester);
router.delete('/:id', protect, admin, deleteSubject);
router.get('/:subjectId/enrolled', protect, getEnrolledStudents);

// Student enrollment
router.post('/enroll', protect, enrollSubject);
router.post('/unenroll', protect, unenrollSubject);
router.get('/student/:studentId', protect, getStudentSubjects);

// Teacher subject assignment
router.post('/teacher/assign', protect, assignTeacherSubject);
router.post('/teacher/unassign', protect, unassignTeacherSubject);
router.get('/teacher/:teacherId', protect, getTeacherSubjects);
router.put('/teacher/toggle-attendance', protect, toggleAttendanceStatus);

module.exports = router;
