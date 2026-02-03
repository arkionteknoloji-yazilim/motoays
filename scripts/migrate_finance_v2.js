
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function migrate() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ahmetpmotor',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    console.log('Starting Finance Module V2 Migration...');

    // 1. TransactionLedger Updates
    console.log('Checking TransactionLedger schema...');
    const [cols] = await pool.query('DESCRIBE TransactionLedger');
    const hasDueDate = cols.some(c => c.Field === 'due_date');
    const hasStatus = cols.some(c => c.Field === 'status');
    const hasAmountTry = cols.some(c => c.Field === 'amount_try');
    const hasFxRate = cols.some(c => c.Field === 'fx_rate');
    
    if (!hasDueDate) {
        await pool.query('ALTER TABLE TransactionLedger ADD COLUMN due_date DATE NULL AFTER created_at');
        console.log('Added due_date to TransactionLedger');
    }
    
    if (!hasStatus) {
        await pool.query("ALTER TABLE TransactionLedger ADD COLUMN status VARCHAR(20) DEFAULT 'COMPLETED' AFTER balance_after_usd");
        console.log('Added status to TransactionLedger');
    }

    if (!hasAmountTry) {
        await pool.query("ALTER TABLE TransactionLedger ADD COLUMN amount_try DECIMAL(14,2) NULL AFTER amount_usd");
        console.log('Added amount_try to TransactionLedger');
    }

    if (!hasFxRate) {
        await pool.query("ALTER TABLE TransactionLedger ADD COLUMN fx_rate DECIMAL(10,4) NULL AFTER amount_try");
        console.log('Added fx_rate to TransactionLedger');
    }

    // 2. Create PaymentMethod table
    console.log('Creating PaymentMethod table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS PaymentMethod (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        type VARCHAR(50) NOT NULL, -- BANK_TRANSFER, CREDIT_CARD, CHECK, CASH
        details JSON, -- Bank info, Installment options etc.
        is_active BOOLEAN DEFAULT 1,
        display_order INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 3. Seed Payment Methods if empty
    const [methods] = await pool.query('SELECT count(*) as count FROM PaymentMethod');
    if (methods[0].count === 0) {
        console.log('Seeding Payment Methods...');
        await pool.query(`
            INSERT INTO PaymentMethod (name, type, details, display_order) VALUES 
            ('Havale / EFT', 'BANK_TRANSFER', '{"bank_accounts": [1, 2]}', 1),
            ('Kredi Kartı', 'CREDIT_CARD', '{"provider": "iyzico", "installments": [1, 3, 6, 9, 12]}', 2),
            ('Çek', 'CHECK', '{"max_days": 90}', 3),
            ('Nakit', 'CASH', '{}', 4)
        `);
    }

    console.log('Migration completed successfully.');
    process.exit(0);
  } catch (e) {
    console.error('Migration Failed:', e);
    process.exit(1);
  }
}

migrate();
