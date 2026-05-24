const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  studentLogin, 
  studentVerify,
  forgotPassword,
  verifyOTP,
  resetPassword
} = require('../controllers/authController');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/student-login', studentLogin);
router.post('/student-verify', studentVerify);
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifyOTP);
router.post('/reset-password', resetPassword);

module.exports = router;
