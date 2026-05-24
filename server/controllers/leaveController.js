const LeaveRequest = require('../models/LeaveRequest');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require('path');

const applyLeave = async (req, res) => {
  const { studentId, startDate, endDate, reason } = req.body;
  const documentPath = req.file ? req.file.path : null;

  if (!documentPath) {
    return res.status(400).json({ message: 'Medical certificate/document is required' });
  }

  try {
    const student = await Student.findByPk(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    // 1. Analyze with Gemini Vision
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });

    const imageBuffer = fs.readFileSync(documentPath);
    const imagePart = {
      inlineData: {
        data: imageBuffer.toString("base64"),
        mimeType: req.file.mimetype,
      },
    };

    const prompt = `
      Analyze this medical certificate/document for a student leave request.
      Student Name: ${student.name}
      Requested Dates: From ${startDate} to ${endDate}
      
      CRITICAL FRAUD DETECTION:
      1. Check if the document appears to be AI-generated or a digital template (e.g., "perfect" alignment, generic fonts, no realistic hospital stamp/logo, or lack of a handwritten signature).
      2. If it looks fake, AI-generated, or digitally manipulated, you MUST set status to 'Rejected' with reason 'Suspected fraudulent/AI-generated document'.
      
      TASKS:
      1. Verify if the document is a valid, authentic medical certificate.
      2. Check if the dates match the requested period.
      3. Extract Clinic/Doctor name.
      
      Respond in JSON format:
      {
        "status": "Approved" or "Rejected",
        "reason": "Detailed explanation of your decision",
        "isAIGenerated": boolean,
        "extractedDates": "Dates found",
        "clinic": "Clinic name"
      }
    `;

    console.log('Sending to Gemini for analysis...');
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    console.log('Received response from Gemini');
    let aiResult;
    try {
      const text = response.text().replace(/```json|```/g, '');
      console.log('AI Raw Text:', text);
      aiResult = JSON.parse(text);
    } catch (e) {
      console.error('JSON Parse Error for AI Response:', e);
      aiResult = { status: 'Pending', reason: 'AI analysis failed to format correctly' };
    }

    // 2. Save Leave Request
    const leaveRequest = await LeaveRequest.create({
      studentId,
      startDate,
      endDate,
      reason,
      documentPath,
      status: aiResult.status || 'Pending',
      aiResponse: aiResult.reason,
    });

    // 3. If AI Approved, update Attendance records
    if (aiResult.status === 'Approved') {
      // Loop through dates and mark as Excused
      const start = new Date(startDate);
      const end = new Date(endDate);
      let current = new Date(start);

      while (current <= end) {
        const dateStr = current.toISOString().split('T')[0];
        // We update all attendance records for this student on this date to 'Excused'
        await Attendance.update(
          { status: 'Excused' },
          { where: { studentId, date: dateStr } }
        );
        current.setDate(current.getDate() + 1);
      }
    }

    res.status(201).json({
      message: aiResult.status === 'Approved' ? 'Leave approved automatically by AI' : 'Leave request submitted for review',
      request: leaveRequest,
      aiAnalysis: aiResult
    });

  } catch (error) {
    console.error('Leave Application Error:', error);
    res.status(500).json({ message: 'Server Error: ' + error.message });
  }
};

const getStudentLeaves = async (req, res) => {
  const { studentId } = req.params;
  try {
    const leaves = await LeaveRequest.findAll({ where: { studentId }, order: [['createdAt', 'DESC']] });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAllLeaves = async (req, res) => {
  try {
    const leaves = await LeaveRequest.findAll({ 
      include: [{ model: Student, attributes: ['name', 'rollNo', 'semester'] }],
      order: [['createdAt', 'DESC']] 
    });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const { Op } = require('sequelize');

const runCleanupTasks = async () => {
  console.log(`[${new Date().toLocaleTimeString()}] Running scheduled cleanup tasks...`);
  try {
    const now = new Date();
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // 1. Find requests to delete (Rejected > 2 days OR any from previous months)
    const leavesToDelete = await LeaveRequest.findAll({
      where: {
        [Op.or]: [
          {
            status: 'Rejected',
            updatedAt: { [Op.lt]: twoDaysAgo }
          },
          {
            createdAt: { [Op.lt]: startOfCurrentMonth }
          }
        ]
      }
    });

    if (leavesToDelete.length > 0) {
      console.log(`CLEANUP: Found ${leavesToDelete.length} leave requests to remove.`);
      
      for (const leave of leavesToDelete) {
        // Delete the file if it exists
        if (leave.documentPath && fs.existsSync(leave.documentPath)) {
          try {
            fs.unlinkSync(leave.documentPath);
          } catch (err) {
            console.error(`Failed to delete file: ${leave.documentPath}`, err);
          }
        }
        // Delete the database record
        await leave.destroy();
      }
      
      console.log(`CLEANUP: Successfully removed ${leavesToDelete.length} records and their files.`);
    }
  } catch (error) {
    console.error('Cleanup Tasks Error:', error);
  }
};

module.exports = { applyLeave, getStudentLeaves, getAllLeaves, runCleanupTasks };
