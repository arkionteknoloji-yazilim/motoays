const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const categoryMap = {
  'SCOOTER': 'Scooter',
  'MOTORCYCLE': 'Motosiklet',
  'EBIKE': 'Elektrikli Bisiklet',
  'BICYCLE': 'Bisiklet',
  'SPARE_PART': 'Yedek Parça',
  'TIRE': 'Lastik',
  'OIL': 'Yağ',
  'BATTERY': 'Akü',
  'ACCESSORY': 'Aksesuar',
  'HELMET': 'Kask',
  'CLOTHING': 'Giyim'
};

async function run() {
  console.log('Connecting to database...');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ahmetpmotor'
  });

  try {
    console.log('Updating category names...');
    for (const [eng, tr] of Object.entries(categoryMap)) {
      const [result] = await conn.query(
        `UPDATE Category SET name=? WHERE name=? AND type='PRODUCT_TYPE'`,
        [tr, eng]
      );
      if (result.affectedRows > 0) {
        console.log(`Updated: ${eng} -> ${tr}`);
      }
    }
    console.log('Done.');
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await conn.end();
  }
}

run();
