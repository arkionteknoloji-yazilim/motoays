const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ahmetpmotor',
  multipleStatements: true
};

async function migrate() {
  let connection;
  try {
    console.log('Connecting to database...');
    connection = await mysql.createConnection(dbConfig);
    
    console.log('Checking Schema...');

    // 1. Attribute Table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS Attribute (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        type VARCHAR(50) DEFAULT 'text',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Attribute table checked/created.');

    // 2. Product Table Extensions
    // Check if columns exist, if not add them
    const [columns] = await connection.query("SHOW COLUMNS FROM Product");
    const columnNames = columns.map(c => c.Field);

    if (!columnNames.includes('meta_title')) {
        await connection.query("ALTER TABLE Product ADD COLUMN meta_title VARCHAR(255)");
        console.log('Added meta_title to Product');
    }
    if (!columnNames.includes('meta_description')) {
        await connection.query("ALTER TABLE Product ADD COLUMN meta_description TEXT");
        console.log('Added meta_description to Product');
    }
    if (!columnNames.includes('slug')) {
        await connection.query("ALTER TABLE Product ADD COLUMN slug VARCHAR(255)");
        // Try to add unique index, might fail if duplicates exist
        try {
            await connection.query("CREATE INDEX idx_product_slug ON Product(slug)");
        } catch(e) {}
        console.log('Added slug to Product');
    }
    if (!columnNames.includes('incoming_eta')) {
        await connection.query("ALTER TABLE Product ADD COLUMN incoming_eta DATE");
        console.log('Added incoming_eta to Product');
    }
    if (!columnNames.includes('brand_id')) {
         // Assuming Brand table might exist or not, just adding column for now
         await connection.query("ALTER TABLE Product ADD COLUMN brand_id BIGINT");
    }
    if (!columnNames.includes('type_id')) {
         await connection.query("ALTER TABLE Product ADD COLUMN type_id BIGINT");
    }
    if (!columnNames.includes('image_url')) {
        await connection.query("ALTER TABLE Product ADD COLUMN image_url VARCHAR(500)");
    }

    // 3. ProductAttributeValue Table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS ProductAttributeValue (
        product_id BIGINT NOT NULL,
        attribute_id BIGINT NOT NULL,
        value VARCHAR(240) NOT NULL,
        PRIMARY KEY (product_id, attribute_id),
        CONSTRAINT fk_pav_product FOREIGN KEY (product_id) REFERENCES Product(id) ON DELETE CASCADE,
        CONSTRAINT fk_pav_attr FOREIGN KEY (attribute_id) REFERENCES Attribute(id) ON DELETE CASCADE
      )
    `);
    console.log('ProductAttributeValue table checked/created.');

    console.log('Migration completed successfully.');

  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    if (connection) await connection.end();
  }
}

migrate();
