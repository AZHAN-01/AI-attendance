const express = require('express');
const router = express.Router();
const Schedule = require('../models/Schedule');
const Subject = require('../models/Subject');
const Class = require('../models/Class');
const { protect } = require('../middleware/auth');

// Add a new schedule
router.post('/', protect, async (req, res) => {
  try {
    const { subjectId, dayOfWeek, startTime, endTime } = req.body;
    const schedule = await Schedule.create({ subjectId, dayOfWeek, startTime, endTime });
    res.status(201).json(schedule);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all schedules for a class/semester
router.get('/class/:classId', protect, async (req, res) => {
  try {
    const schedules = await Schedule.findAll({
      include: [{
        model: Subject,
        where: { classId: req.params.classId }
      }],
      order: [['startTime', 'ASC']]
    });
    res.json(schedules);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
