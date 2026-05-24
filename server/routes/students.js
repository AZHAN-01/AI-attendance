const express = require('express');
const router = express.Router();
const { addStudent, getStudents, getStudentsByClass, deleteStudent, getAllFaceData } = require('../controllers/studentController');
const { protect, admin } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.route('/')
  .post(protect, admin, upload.array('images', 5), addStudent)
  .get(protect, getStudents);

router.get('/faces', getAllFaceData); // Public for registration face check
router.get('/class/:classId', protect, getStudentsByClass);
router.get('/:id', protect, require('../controllers/studentController').getStudentById);
router.delete('/:id', protect, admin, deleteStudent);
router.post('/:id/suspend', protect, admin, require('../controllers/studentController').suspendStudent);
router.post('/:id/unsuspend', protect, admin, require('../controllers/studentController').unsuspendStudent);

module.exports = router;
