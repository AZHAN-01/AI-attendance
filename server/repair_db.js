const { sequelize } = require('./config/db');

async function fullReset() {
  try {
    console.log('Starting Full Database Reset...');
    
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    
    const tables = [
      'Attendances',
      'StudentSubjects',
      'TeacherSubjects',
      'Subjects',
      'Students',
      'Classes',
      'Users'
    ];
    
    for (const table of tables) {
      await sequelize.query(`DROP TABLE IF EXISTS ${table}`);
      console.log(`Table "${table}" dropped.`);
    }
    
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    
    console.log('Full Reset complete. Starting server to recreate tables...');
    process.exit(0);
  } catch (err) {
    console.error('Reset failed:', err);
    process.exit(1);
  }
}

fullReset();
