const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ahmetpmotordb',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function migrate() {
    try {
        console.log('Migrating database...');
        
        await pool.query(`
            CREATE TABLE IF NOT EXISTS SiteSetting (
              id BIGINT AUTO_INCREMENT PRIMARY KEY,
              setting_key VARCHAR(100) NOT NULL UNIQUE,
              setting_value TEXT,
              description VARCHAR(255),
              updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        console.log('SiteSetting table created.');

        await pool.query(`
            CREATE TABLE IF NOT EXISTS Theme (
              id BIGINT AUTO_INCREMENT PRIMARY KEY,
              name VARCHAR(100) NOT NULL UNIQUE,
              description TEXT,
              is_active TINYINT(1) NOT NULL DEFAULT 0,
              config_json JSON,
              created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('Theme table created.');
        
        // Insert default settings if empty
        const [settings] = await pool.query('SELECT count(*) c FROM SiteSetting');
        if (settings[0].c === 0) {
            await pool.query(`INSERT INTO SiteSetting (setting_key, setting_value, description) VALUES 
                ('site_title', 'Ahmet P Motor', 'Site Title'),
                ('contact_email', 'info@ahmetpmotor.com', 'Contact Email'),
                ('contact_phone', '+90 555 123 45 67', 'Contact Phone'),
                ('footer_text', '© 2025 Ahmet P Motor. All rights reserved.', 'Footer Text')
            `);
            console.log('Default settings inserted.');
        }

        // Insert default themes if empty
        const [themes] = await pool.query('SELECT count(*) c FROM Theme');
        if (themes[0].c === 0) {
            await pool.query(`INSERT INTO Theme (name, description, is_active, config_json) VALUES 
                ('default', 'Default Blue Theme', 1, '{"primary_color": "#007bff", "secondary_color": "#6c757d"}'),
                ('dark', 'Dark Mode Theme', 0, '{"primary_color": "#343a40", "secondary_color": "#f8f9fa"}'),
                ('red', 'Red Passion Theme', 0, '{"primary_color": "#dc3545", "secondary_color": "#ffeeba"}')
            `);
            console.log('Default themes inserted.');
        }

        console.log('Migration completed.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
