const express = require('express');
const router = express.Router();
const { getAIInsights, handleChat } = require('../controllers/aiController');
const { protect } = require('../middleware/auth');

router.post('/insights', protect, getAIInsights);
router.post('/chat', protect, handleChat);

module.exports = router;
