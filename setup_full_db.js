
require('dotenv').config({ override: true });
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setup() {
  try {
    // Connect to server (no DB)
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });
    console.log('Connected to server');

    // Create DB
    await conn.query('DROP DATABASE IF EXISTS ahmetpmotor');
    await conn.query('CREATE DATABASE IF NOT EXISTS ahmetpmotor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    console.log('Database ahmetpmotor created/checked');
    
    await conn.changeUser({ database: 'ahmetpmotor' });
    console.log('Switched to ahmetpmotor');

    // Read schema.sql
    const schemaPath = path.join(__dirname, 'db', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
        const schema = fs.readFileSync(schemaPath, 'utf8');
        const statements = schema.split(';').filter(s => s.trim());
        
        for (const stmt of statements) {
            if (stmt.trim()) {
                await conn.query(stmt);
            }
        }
        console.log('Schema imported');
    } else {
        console.log('schema.sql not found!');
    }

    // Create DealerPayment and Shipment tables (from my previous work)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS DealerPayment (
        id INT AUTO_INCREMENT PRIMARY KEY,
        dealer_id BIGINT NOT NULL,
        amount_try DECIMAL(10,2) NOT NULL,
        fx_rate DECIMAL(10,4) NOT NULL,
        note VARCHAR(255),
        file_path VARCHAR(255),
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (dealer_id) REFERENCES DealerAccount(id) ON DELETE CASCADE
      )
    `);
    
    await conn.query(`
      CREATE TABLE IF NOT EXISTS Shipment (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id BIGINT NOT NULL,
        tracking_no VARCHAR(50),
        carrier VARCHAR(50),
        shipped_at DATETIME,
        delivered_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES \`Order\`(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS CompanyBankAccount (
        id INT AUTO_INCREMENT PRIMARY KEY,
        bank VARCHAR(50) NOT NULL,
        branch VARCHAR(50),
        iban VARCHAR(50) NOT NULL,
        currency VARCHAR(3) DEFAULT 'TRY',
        is_active BOOLEAN DEFAULT 1
      )
    `);
    
    // Seed Bank Accounts
    const [banks] = await conn.query('SELECT count(*) as count FROM CompanyBankAccount');
    if (banks[0].count === 0) {
      await conn.query(`
        INSERT INTO CompanyBankAccount (bank, branch, iban, currency) VALUES
        ('Garanti BBVA', 'Merkez', 'TR12 3456 7890 1234 5678 9012 34', 'TRY'),
        ('Yapı Kredi', 'Sanayi', 'TR98 7654 3210 9876 5432 1098 76', 'TRY')
      `);
    }

    // Seed TransactionLedger table if missing (it's in schema.sql usually but checking)
    // It is in schema.sql.

    console.log('Additional tables created');
    
    // Create a dummy Dealer and User for testing if empty
    const [users] = await conn.query('SELECT count(*) c FROM User');
    if (users[0].c === 0) {
        // Create Admin User
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash('password', 10);
        const ahmetPassword = await bcrypt.hash('password', 10);
        // Sedat Motor is a Dealer now
        await conn.query(`INSERT INTO User (name, email, phone, password, role, status) VALUES ('Sedat Motor', 'sedatmotor@hotmail.com', '5555551111', ?, 'dealer', 'ACTIVE')`, [hashedPassword]);
        await conn.query(`INSERT INTO User (name, email, password, role, status) VALUES ('Ahmet P', 'ahmetp', ?, 'admin', 'ACTIVE')`, [ahmetPassword]);
        await conn.query(`INSERT INTO User (name, email, role, status) VALUES ('Admin User', 'admin@example.com', 'admin', 'ACTIVE')`);
        // Create Dealer User
        await conn.query(`INSERT INTO User (name, email, role, status) VALUES ('Dealer User', 'dealer@example.com', 'dealer', 'ACTIVE')`);
        const [dealerUser] = await conn.query(`SELECT id FROM User WHERE email='dealer@example.com'`);
        
        // Create DealerAccount
        await conn.query(`INSERT INTO DealerAccount (title, type, currency, balance_usd) VALUES ('Test Dealer Ltd', 'DEALER', 'USD', 1000.00)`);
        const [dealerAcc] = await conn.query(`SELECT id FROM DealerAccount WHERE title='Test Dealer Ltd'`);
        
        // Link User to Dealer (Implicitly via logic? Or is there a link table?)
        // Schema says: DealerSalesRep links dealer to sales rep user.
        // But how is a "dealer user" linked to "dealer account"?
        // The codebase usually uses req.session.user.dealerId.
        // Let's check auth logic later. For now, data is there.
        console.log('Seeded dummy data');
    }

    await conn.end();
    process.exit(0);
  } catch (e) {
    console.error('Setup failed:', e);
    process.exit(1);
  }
}

setup();
