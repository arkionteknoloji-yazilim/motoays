const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load .env from project root
dotenv.config({ path: path.join(__dirname, '../.env') });

async function run() {
  console.log('Connecting to database...');
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ahmetpmotor'
    });
  } catch (e) {
    console.error('Connection failed:', e.message);
    process.exit(1);
  }

  const indexes = [
    { table: 'LedgerEntry', name: 'idx_ledger_dealer', cols: ['dealer_id'] },
    { table: 'LedgerEntry', name: 'idx_ledger_created', cols: ['created_at'] },
    { table: 'LedgerEntry', name: 'idx_ledger_type', cols: ['type'] },
    { table: '`Order`', name: 'idx_order_dealer', cols: ['dealer_id'] },
    { table: '`Order`', name: 'idx_order_status', cols: ['status'] },
    { table: '`Order`', name: 'idx_order_created', cols: ['created_at'] },
    { table: 'Product', name: 'idx_product_active', cols: ['is_active'] },
    { table: 'Product', name: 'idx_product_price', cols: ['price_usd'] }
  ];

  for (const idx of indexes) {
    try {
      console.log(`Adding index ${idx.name} to ${idx.table}...`);
      await conn.query(`CREATE INDEX ${idx.name} ON ${idx.table} (${idx.cols.join(',')})`);
      console.log('Done.');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log(`Index ${idx.name} already exists.`);
      } else {
        console.warn(`Failed to add index ${idx.name}: ${e.message}`);
      }
    }
  }

  await conn.end();
  console.log('Index creation process completed.');
}

run().catch(e => console.error(e));
