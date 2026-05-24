const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Student = require('./Student');
const Subject = require('./Subject');

const Attendance = sequelize.define('Attendance', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  studentId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Student,
      key: 'id',
    },
  },
  subjectId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Subject,
      key: 'id',
    },
  },
  date: {
    type: DataTypes.STRING, // YYYY-MM-DD
    allowNull: false,
  },
  time: {
    type: DataTypes.STRING, // HH:MM:SS
    allowNull: false,
  },
  latitude: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  longitude: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('Present', 'Absent', 'Excused'),
    defaultValue: 'Present',
  },
}, {
  indexes: [
    {
      unique: true,
      fields: ['studentId', 'date', 'subjectId']
    }
  ]
});

// Relationships
Attendance.belongsTo(Student, { foreignKey: 'studentId' });
Attendance.belongsTo(Subject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });
Student.hasMany(Attendance, { foreignKey: 'studentId' });
Subject.hasMany(Attendance, { foreignKey: 'subjectId', onDelete: 'CASCADE' });

module.exports = Attendance;
