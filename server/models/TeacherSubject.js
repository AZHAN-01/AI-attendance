const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const User = require('./User');
const Subject = require('./Subject');

const TeacherSubject = sequelize.define('TeacherSubject', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  teacherId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: User,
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
  isAttendanceActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  indexes: [
    {
      unique: true,
      fields: ['teacherId', 'subjectId'],
    },
  ],
});

// Relationships
TeacherSubject.belongsTo(User, { foreignKey: 'teacherId' });
TeacherSubject.belongsTo(Subject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });
User.hasMany(TeacherSubject, { foreignKey: 'teacherId' });
Subject.hasMany(TeacherSubject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });

module.exports = TeacherSubject;
