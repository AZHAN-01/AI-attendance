const express = require('express');
const router = express.Router();
const { createClass, getClasses, deleteClass } = require('../controllers/classController');
const { protect, admin } = require('../middleware/auth');

router.route('/')
  .post(protect, admin, createClass)
  .get(getClasses);

router.delete('/:id', protect, admin, deleteClass);

module.exports = router;
