const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Student = sequelize.define('Student', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  rollNo: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  semester: {
    type: DataTypes.STRING, // "1st Sem" to "8th Sem"
    allowNull: false,
  },
  faceData: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
    get() {
      const rawValue = this.getDataValue('faceData');
      return rawValue ? JSON.parse(rawValue) : null;
    },
    set(value) {
      this.setDataValue('faceData', JSON.stringify(value));
    },
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  suspendedUntil: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  lastAlertedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
});

module.exports = Student;
