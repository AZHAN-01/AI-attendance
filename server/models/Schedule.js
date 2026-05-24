const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Subject = require('./Subject');

const Schedule = sequelize.define('Schedule', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  subjectId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Subject,
      key: 'id',
    },
  },
  dayOfWeek: {
    type: DataTypes.ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Everyday'),
    allowNull: false,
    defaultValue: 'Everyday',
  },
  startTime: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  endTime: {
    type: DataTypes.TIME,
    allowNull: false,
  },
});

Schedule.belongsTo(Subject, { foreignKey: 'subjectId' });
Subject.hasMany(Schedule, { foreignKey: 'subjectId' });

module.exports = Schedule;
