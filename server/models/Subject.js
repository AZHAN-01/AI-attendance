const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Class = require('./Class');

const Subject = sequelize.define('Subject', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  code: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  classId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Class,
      key: 'id',
    },
  },
});

// Relationships
Subject.belongsTo(Class, { foreignKey: 'classId' });
Class.hasMany(Subject, { foreignKey: 'classId' });

module.exports = Subject;
