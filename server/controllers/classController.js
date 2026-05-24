const Class = require('../models/Class');
const Student = require('../models/Student');

const createClass = async (req, res) => {
  const { className, section } = req.body;

  try {
    const newClass = await Class.create({
      className,
      section,
    });

    res.status(201).json(newClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getClasses = async (req, res) => {
  try {
    const classes = await Class.findAll({
      include: [{ model: Student, attributes: ['id', 'name', 'rollNo'] }]
    });
    res.json(classes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteClass = async (req, res) => {
  try {
    const classData = await Class.findByPk(req.params.id);

    if (classData) {
      await classData.destroy();
      res.json({ message: 'Class removed' });
    } else {
      res.status(404).json({ message: 'Class not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createClass,
  getClasses,
  deleteClass,
};
