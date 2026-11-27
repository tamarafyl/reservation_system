const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

async function createAdmin() {
  try {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await pool.query(
  `INSERT INTO users (name, email, password, role) 
   VALUES ($1, $2, $3, $4) 
   ON CONFLICT (email) DO UPDATE SET password = $3;`,
  ['Administrator', 'admin@sport.pl', hashedPassword, 'admin']
);
    console.log('Konto administratora zostało pomyślnie utworzone z poprawnym hashem!');
  } catch (err) {
    console.error('Błąd:', err);
  } finally {
    pool.end();
  }
}

createAdmin();