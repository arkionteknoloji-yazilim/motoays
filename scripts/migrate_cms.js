
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ahmetpmotor_b2b',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

async function migrate() {
  let pool;
  try {
    pool = mysql.createPool(dbConfig);
    console.log('Connected to database for CMS migration...');

    // 1. Pages Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS Page (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL UNIQUE,
        content LONGTEXT,
        is_active TINYINT(1) DEFAULT 1,
        meta_title VARCHAR(255),
        meta_desc TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('Page table created/verified.');

    // 2. Banners Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS Banner (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255),
        image_url VARCHAR(500) NOT NULL,
        link_url VARCHAR(500),
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        location VARCHAR(50) DEFAULT 'homepage_slider',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Banner table created/verified.');

    // 3. SiteMenu Table (Simple menu items)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS SiteMenu (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(100) NOT NULL,
        url VARCHAR(255) NOT NULL,
        menu_type VARCHAR(50) DEFAULT 'header', -- header, footer, sidebar
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        parent_id BIGINT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('SiteMenu table created/verified.');

    // Seed default Pages if empty
    const [pages] = await pool.query('SELECT count(*) as c FROM Page');
    if (pages[0].c === 0) {
      await pool.query(`
        INSERT INTO Page (title, slug, content, is_active) VALUES 
        ('Hakkımızda', 'hakkimizda', '<h2>Hakkımızda</h2><p>Ahmet P Motor olarak yıllardır sektörde hizmet vermekteyiz...</p>', 1),
        ('İletişim', 'iletisim', '<h2>İletişim</h2><p>Bize ulaşın: info@ahmetpmotor.com</p>', 1),
        ('Gizlilik Politikası', 'gizlilik-politikasi', '<h2>Gizlilik Politikası</h2><p>Gizliliğiniz bizim için önemlidir...</p>', 1),
        ('Kullanım Koşulları', 'kullanim-kosullari', '<h2>Kullanım Koşulları</h2><p>Site kullanım şartları...</p>', 1)
      `);
      console.log('Default pages seeded.');
    }

    // Seed default Banners if empty
    const [banners] = await pool.query('SELECT count(*) as c FROM Banner');
    if (banners[0].c === 0) {
      await pool.query(`
        INSERT INTO Banner (title, image_url, link_url, display_order) VALUES 
        ('Yaz İndirimi', 'https://placehold.co/1200x400/3b82f6/ffffff?text=Yaz+Indirimi', '/category/yaz', 1),
        ('Yeni Sezon', 'https://placehold.co/1200x400/ef4444/ffffff?text=Yeni+Sezon', '/category/yeni', 2)
      `);
      console.log('Default banners seeded.');
    }

    // Seed default Menu items if empty
    const [menus] = await pool.query('SELECT count(*) as c FROM SiteMenu');
    if (menus[0].c === 0) {
      await pool.query(`
        INSERT INTO SiteMenu (title, url, menu_type, display_order) VALUES 
        ('Anasayfa', '/', 'header', 1),
        ('Ürünler', '/products', 'header', 2),
        ('Hakkımızda', '/page/hakkimizda', 'header', 3),
        ('İletişim', '/page/iletisim', 'header', 4),
        ('Gizlilik', '/page/gizlilik-politikasi', 'footer', 1),
        ('Kullanım Şartları', '/page/kullanim-kosullari', 'footer', 2)
      `);
      console.log('Default menu items seeded.');
    }

    console.log('CMS Migration completed successfully.');
    process.exit(0);

  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    if (pool) await pool.end();
  }
}

migrate();
