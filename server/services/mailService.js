const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendLowAttendanceEmail = async (studentEmail, studentName, percentage) => {
  const mailOptions = {
    from: `"Smart AI Attendance" <${process.env.EMAIL_USER || 'no-reply@smartattendance.local'}>`,
    to: studentEmail,
    subject: '⚠️ Low Attendance Alert - Smart AI Attendance',
    html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #3b82f6; margin: 0;">Smart AI Attendance</h1>
          <p style="color: #64748b; font-size: 14px;">Academic Performance & Monitoring</p>
        </div>
        
        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin-bottom: 20px;">
          <p style="color: #b91c1c; font-weight: bold; margin: 0;">Urgent: Low Attendance Threshold Reached</p>
        </div>

        <p style="color: #334155; font-size: 16px;">Dear <strong>${studentName}</strong>,</p>
        
        <p style="color: #475569; line-height: 1.6;">
          Our system has identified that your current attendance is 
          <span style="color: #ef4444; font-weight: bold; font-size: 18px;">${percentage}%</span>.
        </p>

        <p style="color: #475569; line-height: 1.6;">
          As per university regulations, a minimum of <strong>75%</strong> attendance is required to be eligible for final examinations. 
          Please ensure you attend your upcoming classes to improve your attendance record.
        </p>

        <div style="margin: 30px 0; text-align: center;">
          <a href="http://localhost:5173/dashboard" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">View My Dashboard</a>
        </div>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;">
        
        <p style="color: #94a3b8; font-size: 12px; text-align: center;">
          This is an automated message. Please do not reply directly to this email.<br>
          © 2024 Smart AI Attendance System
        </p>
      </div>
    `,
  };

  // Mock sending if email credentials are not set
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log(`[MOCK EMAIL] Alert sent to ${studentEmail} (Attendance: ${percentage}%)`);
    return true;
  }

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent: ' + info.response);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
};

module.exports = { sendLowAttendanceEmail };
