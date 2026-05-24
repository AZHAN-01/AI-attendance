const { sequelize } = require('../config/db');

async function fixConstraints() {
  try {
    console.log('Starting Foreign Key Constraint Repair...');
    
    // 1. Disable checks
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    console.log('Foreign key checks disabled.');

    // 2. Get all constraints for the relevant tables
    const [constraints] = await sequelize.query(`
      SELECT CONSTRAINT_NAME, TABLE_NAME 
      FROM information_schema.KEY_COLUMN_USAGE 
      WHERE TABLE_SCHEMA = 'attendance_db' 
      AND TABLE_NAME IN ('attendances', 'studentsubjects', 'teachersubjects', 'subjects')
      AND REFERENCED_TABLE_NAME IS NOT NULL
    `);

    console.log(`Found ${constraints.length} constraints to remove.`);

    // 3. Drop all found constraints
    for (const c of constraints) {
      try {
        await sequelize.query(`ALTER TABLE ${c.TABLE_NAME} DROP FOREIGN KEY ${c.CONSTRAINT_NAME}`);
        console.log(`Dropped ${c.CONSTRAINT_NAME} from ${c.TABLE_NAME}`);
      } catch (e) {
        console.log(`Could not drop ${c.CONSTRAINT_NAME}: ${e.message}`);
      }
    }

    // 4. Re-enable checks
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('Foreign key checks re-enabled.');

    console.log('Constraints dropped. Restarting server to recreate them cleanly via Sequelize Sync...');
    process.exit(0);
  } catch (err) {
    console.error('Repair failed:', err);
    process.exit(1);
  }
}

fixConstraints();
