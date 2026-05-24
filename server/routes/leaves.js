const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { applyLeave, getStudentLeaves, getAllLeaves } = require('../controllers/leaveController');
const { protect } = require('../middleware/auth');

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/leaves');
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ 
  storage,
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|pdf/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) return cb(null, true);
    cb(new Error('Only images and PDFs are allowed'));
  }
});

router.post('/apply', protect, upload.single('document'), applyLeave);
router.get('/student/:studentId', protect, getStudentLeaves);
router.get('/all', protect, getAllLeaves);

module.exports = router;
