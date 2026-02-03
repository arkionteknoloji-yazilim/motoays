const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

async function run() {
  const sql = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
  const statements = sql.split(/;\s*\n/).filter(s => s.trim().length);
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });
    try {
      await conn.query(`USE \`${process.env.DB_NAME || 'ahmetpmotor'}\``);
    } catch (useErr) {
      try {
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'ahmetpmotor'}\``);
        await conn.query(`USE \`${process.env.DB_NAME || 'ahmetpmotor'}\``);
      } catch (createErr) {
        console.error(createErr);
        process.exit(1);
      }
    }
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
  try {
    for (const s of statements) {
      await conn.query(s);
    }
    console.log('Schema applied');
  } finally {
    await conn.end();
    process.exit(0);
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
