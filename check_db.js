
require('dotenv').config();
const mysql = require('mysql2/promise');

async function check() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'ahmetpmotor'
  });
  
  const [cols] = await conn.query('SHOW COLUMNS FROM User');
  console.log(cols.map(c => c.Field));
  
  const [banks] = await conn.query('SHOW COLUMNS FROM CompanyBankAccount');
  console.log(banks.map(c => c.Field));
  
  process.exit();
}

check().catch(console.error);
