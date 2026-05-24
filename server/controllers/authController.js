const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const sendEmail = require('../utils/sendEmail');

const registerUser = async (req, res) => {
  const { name, email, password, role, rollNo, semester, faceData } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  const normalizedEmail = email.trim().toLowerCase();

  try {
    // For Student registration
    if (role === 'Student') {
      if (!rollNo || !semester || !faceData) {
        return res.status(400).json({ message: 'Roll No, Semester, and Face Data are required for students' });
      }

      // Create user with provided email
      const userExists = await User.findOne({ where: { email: normalizedEmail } });
      if (userExists) {
        return res.status(400).json({ message: 'User with this email already exists' });
      }
      
      const user = await User.create({
        name,
        email: normalizedEmail,
        password: rollNo, // Default password
        role: 'Student',
      });
      
      const student = await Student.create({
        rollNo,
        name,
        semester,
        faceData: typeof faceData === 'string' ? JSON.parse(faceData) : faceData,
        userId: user.id, // Link to user
      });

      return res.status(201).json({
        id: user.id,
        studentId: student.id,
        name: user.name,
        rollNo: student.rollNo,
        semester: student.semester,
        role: user.role,
        faceData: student.faceData,
        suspendedUntil: student.suspendedUntil,
        token: generateToken(user.id),
      });
    }

    // For Teacher/Admin registration
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }

    const userExists = await User.findOne({ where: { email: normalizedEmail } });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = await User.create({ name, email: normalizedEmail, password, role });

    res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user.id),
    });
  } catch (error) {
    console.error('Registration Error:', error);
    // If it's a validation error from Sequelize
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors[0].path;
      return res.status(400).json({ message: `${field.charAt(0).toUpperCase() + field.slice(1)} is already registered.` });
    }
    res.status(500).json({ message: 'Server Error: ' + error.message });
  }
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const user = await User.findOne({ where: { email: normalizedEmail } });

    if (user && (await user.matchPassword(password))) {
      res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: generateToken(user.id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Student login: Step 1 - get face data by rollNo for client-side comparison
const studentLogin = async (req, res) => {
  const { rollNo } = req.body;

  try {
    const student = await Student.findOne({ where: { rollNo } });

    if (!student) {
      return res.status(404).json({ message: 'Student not found with this Roll Number' });
    }

    // Return student info + face data for client-side face matching
    res.json({
      studentId: student.id,
      name: student.name,
      rollNo: student.rollNo,
      semester: student.semester,
      faceData: student.faceData, // Client will compare live face against this
      suspendedUntil: student.suspendedUntil,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Student login: Step 2 - after face match confirmed on client, issue token
const studentVerify = async (req, res) => {
  const { rollNo } = req.body;

  try {
    const student = await Student.findOne({ where: { rollNo } });
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    let user;
    if (student.userId) {
      user = await User.findByPk(student.userId);
    } else {
      // Fallback for old records
      const autoEmail = `${rollNo.toLowerCase().replace(/\s+/g, '')}@student.attendance.local`;
      user = await User.findOne({ where: { email: autoEmail } });
    }

    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    res.json({
      id: user.id,
      studentId: student.id,
      name: user.name,
      rollNo: student.rollNo,
      semester: student.semester,
      role: user.role,
      faceData: student.faceData,
      suspendedUntil: student.suspendedUntil,
      token: generateToken(user.id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const forgotPassword = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  console.log('Forgot Password Request for email:', normalizedEmail);
  try {
    const user = await User.findOne({ where: { email: normalizedEmail } });
    if (!user) {
      console.log('User not found for email:', normalizedEmail);
      return res.status(404).json({ message: 'No user found with this email' });
    }

    console.log('User found with role:', user.role);
    if (user.role === 'Student') {
      return res.status(403).json({ message: 'Student accounts must contact HOD for password resets' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetOTP = otp;
    user.resetOTPExpire = Date.now() + 10 * 60 * 1000; // 10 minutes
    await user.save();

    try {
      await sendEmail({
        email: user.email,
        subject: 'Password Reset OTP - Smart AI Attendance',
        message: `Your OTP for password reset is: ${otp}. It will expire in 10 minutes. If you did not request this, please ignore this email.`,
      });
      res.json({ message: 'OTP sent successfully' });
    } catch (err) {
      user.resetOTP = null;
      user.resetOTPExpire = null;
      await user.save();
      console.error('Email Send Error:', err);
      return res.status(500).json({ message: 'Failed to send OTP email. Please try again later.' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const user = await User.findOne({ 
      where: { 
        email: normalizedEmail, 
        resetOTP: otp 
      } 
    });

    if (!user || !user.resetOTPExpire || user.resetOTPExpire < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    res.json({ message: 'OTP verified successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const user = await User.findOne({ 
      where: { 
        email: normalizedEmail, 
        resetOTP: otp 
      } 
    });

    if (!user || !user.resetOTPExpire || user.resetOTPExpire < Date.now()) {
      return res.status(400).json({ message: 'Verification session expired' });
    }

    // Update password
    user.password = newPassword;
    user.resetOTP = null;
    user.resetOTPExpire = null;
    await user.save();

    res.json({ message: 'Password reset successful. You can now login with your new password.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

module.exports = {
  registerUser,
  loginUser,
  studentLogin,
  studentVerify,
  forgotPassword,
  verifyOTP,
  resetPassword,
};
