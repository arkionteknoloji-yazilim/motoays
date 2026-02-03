
require('dotenv').config();
const mysql = require('mysql2/promise');

async function migrate() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    console.log('Adding slug, seo_title, seo_description to Product table...');
    
    // Check if columns exist first to avoid errors if re-run
    const [cols] = await pool.query('DESCRIBE Product');
    const hasSlug = cols.some(c => c.Field === 'slug');
    const hasSeoTitle = cols.some(c => c.Field === 'seo_title');
    const hasSeoDesc = cols.some(c => c.Field === 'seo_description');

    if (!hasSlug) {
      await pool.query('ALTER TABLE Product ADD COLUMN slug VARCHAR(190) DEFAULT NULL');
      await pool.query('CREATE INDEX idx_product_slug ON Product(slug)');
      console.log('Added slug column.');
    }

    if (!hasSeoTitle) {
      await pool.query('ALTER TABLE Product ADD COLUMN seo_title VARCHAR(255) DEFAULT NULL');
      console.log('Added seo_title column.');
    }

    if (!hasSeoDesc) {
      await pool.query('ALTER TABLE Product ADD COLUMN seo_description VARCHAR(255) DEFAULT NULL');
      console.log('Added seo_description column.');
    }

    // Populate slugs for existing products
    const [products] = await pool.query('SELECT id, name FROM Product WHERE slug IS NULL');
    console.log(`Found ${products.length} products without slug. Updating...`);

    const slugify = (text) => {
      return text.toString().toLowerCase()
        .replace(/\s+/g, '-')           // Replace spaces with -
        .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
        .replace(/\-\-+/g, '-')         // Replace multiple - with single -
        .replace(/^-+/, '')             // Trim - from start of text
        .replace(/-+$/, '');            // Trim - from end of text
    };

    for (const p of products) {
      let slug = slugify(p.name);
      if (!slug) slug = `product-${p.id}`;
      
      // Ensure uniqueness (simple check)
      // In a real scenario, we might need more robust checking, but for now appends ID if collision
      // Actually, let's just append ID to be safe and unique always for this migration, or try to keep it clean.
      // Let's try clean first, if duplicate, append ID.
      
      try {
        await pool.query('UPDATE Product SET slug=? WHERE id=?', [slug, p.id]);
      } catch (e) {
        // If duplicate entry error, append ID
        if (e.code === 'ER_DUP_ENTRY') {
          slug = `${slug}-${p.id}`;
          await pool.query('UPDATE Product SET slug=? WHERE id=?', [slug, p.id]);
        } else {
          console.error(`Failed to update slug for product ${p.id}:`, e.message);
        }
      }
    }

    console.log('Migration completed.');

  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

migrate();
