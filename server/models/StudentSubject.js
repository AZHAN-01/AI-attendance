const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Student = require('./Student');
const Subject = require('./Subject');

const StudentSubject = sequelize.define('StudentSubject', {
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
}, {
  indexes: [
    {
      unique: true,
      fields: ['studentId', 'subjectId']
    }
  ]
});

// Relationships
StudentSubject.belongsTo(Student, { foreignKey: 'studentId' });
StudentSubject.belongsTo(Subject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });
Student.hasMany(StudentSubject, { foreignKey: 'studentId' });
Subject.hasMany(StudentSubject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });

module.exports = StudentSubject;
