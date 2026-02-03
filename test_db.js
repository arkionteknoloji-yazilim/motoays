
require('dotenv').config({ override: true });
const mysql = require('mysql2/promise');

async function checkDb(dbName) {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: dbName
    });
    console.log(`Connected to ${dbName}!`);
    const [rows] = await conn.query('SHOW TABLES');
    console.log(`Tables in ${dbName}:`, rows.map(r => Object.values(r)[0]).join(', '));
    await conn.end();
  } catch (e) {
    console.log(`Failed to connect to ${dbName}: ${e.message}`);
  }
}

async function test() {
  await checkDb('ticaret');
  await checkDb('tncmrl');
}

test();
