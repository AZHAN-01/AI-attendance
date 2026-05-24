const { Sequelize } = require('sequelize');
const dotenv = require('dotenv');

dotenv.config();

const sequelize = new Sequelize(
  process.env.DB_NAME || 'attendance_db',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    dialect: 'mysql',
    logging: false, // Set to true to see SQL queries in console
  }
);

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('MySQL Connected using Sequelize...');
    
    // Sync all models
    await sequelize.sync();
    console.log('Database models synced.');

    // Safely add lastAlertedAt column if it doesn't exist (ignores duplicate column error)
    try {
      await sequelize.query('ALTER TABLE `Students` ADD COLUMN `lastAlertedAt` DATETIME NULL;');
      console.log('Successfully checked/added lastAlertedAt column to Students table.');
    } catch (queryErr) {
      if (queryErr.parent && queryErr.parent.code === 'ER_DUP_FIELDNAME') {
        console.log('lastAlertedAt column already exists in Students table.');
      } else {
        console.error('Warning: Could not check/add lastAlertedAt column:', queryErr.message);
      }
    }
  } catch (err) {
    console.error('Unable to connect to the database:', err);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
