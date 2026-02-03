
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
    console.log('Starting Finance Module Migration...');

    // 1. Add due_date to TransactionLedger
    console.log('Checking TransactionLedger schema...');
    const [cols] = await pool.query('DESCRIBE TransactionLedger');
    const hasDueDate = cols.some(c => c.Field === 'due_date');
    const hasStatus = cols.some(c => c.Field === 'status');
    
    if (!hasDueDate) {
        await pool.query('ALTER TABLE TransactionLedger ADD COLUMN due_date DATE NULL AFTER created_at');
        console.log('Added due_date to TransactionLedger');
    }
    
    if (!hasStatus) {
        await pool.query("ALTER TABLE TransactionLedger ADD COLUMN status VARCHAR(20) DEFAULT 'COMPLETED' AFTER balance_after_usd");
        console.log('Added status to TransactionLedger');
    }

    // 2. Create PaymentMethod table
    console.log('Creating PaymentMethod table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS PaymentMethod (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        type VARCHAR(50) NOT NULL, -- BANK_TRANSFER, CREDIT_CARD, CHECK, CASH
        details JSON, -- Bank details, installment options, etc.
        is_active BOOLEAN DEFAULT 1,
        display_order INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 3. Create ExchangeRateHistory table
    console.log('Creating ExchangeRateHistory table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ExchangeRateHistory (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        currency_from VARCHAR(10) NOT NULL,
        currency_to VARCHAR(10) NOT NULL,
        rate DECIMAL(10, 4) NOT NULL,
        source VARCHAR(50) DEFAULT 'MANUAL',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 4. Seed Default Payment Methods
    const [methods] = await pool.query('SELECT count(*) as count FROM PaymentMethod');
    if (methods[0].count === 0) {
        console.log('Seeding default payment methods...');
        await pool.query(`
            INSERT INTO PaymentMethod (name, type, details, display_order) VALUES 
            ('Havale / EFT', 'BANK_TRANSFER', '{"banks": [{"name": "Garanti", "iban": "TR1234..."}]}', 1),
            ('Kredi Kartı (Tek Çekim)', 'CREDIT_CARD', '{"installments": 1, "commission": 0}', 2),
            ('Kredi Kartı (3 Taksit)', 'CREDIT_CARD', '{"installments": 3, "commission": 2.5}', 3),
            ('Çek (30 Gün)', 'CHECK', '{"days": 30}', 4),
            ('Nakit', 'CASH', '{}', 5)
        `);
    }

    console.log('Migration completed successfully.');

  } catch (e) {
    console.error('Migration failed:', e);
  } finally {
    await pool.end();
  }
}

migrate();
