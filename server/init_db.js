const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

async function initDB() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });
    
    console.log('Connected to MySQL server.');
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'attendance_db'}\`;`);
    console.log(`Database "${process.env.DB_NAME || 'attendance_db'}" checked/created.`);
    await connection.end();
  } catch (err) {
    console.error('Error initializing database:', err);
  }
}

initDB();
