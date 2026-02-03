const { pool } = require('../src/db');

async function run() {
  try {
    console.log('--- Checking Schema ---');
    // 1. Check/Add slug column
    const [cols] = await pool.query("SHOW COLUMNS FROM Product LIKE 'slug'");
    if (cols.length === 0) {
      console.log('Adding slug column...');
      await pool.query("ALTER TABLE Product ADD COLUMN slug VARCHAR(255)");
      await pool.query("CREATE INDEX idx_product_slug ON Product(slug)");
    } else {
      console.log('slug column already exists.');
    }

    // 2. Backfill slugs
    console.log('--- Backfilling Slugs ---');
    const [products] = await pool.query("SELECT id, name FROM Product WHERE slug IS NULL OR slug = ''");
    console.log(`Found ${products.length} products to update.`);
    
    const slugify = (text) => text.toString().toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w\-]+/g, '')
      .replace(/\-\-+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '');

    for (const p of products) {
      let slug = slugify(p.name);
      let uniqueSlug = slug;
      let counter = 1;
      while(true) {
         const [existing] = await pool.query("SELECT id FROM Product WHERE slug=? AND id!=?", [uniqueSlug, p.id]);
         if(existing.length === 0) break;
         uniqueSlug = `${slug}-${counter}`;
         counter++;
      }
      await pool.query("UPDATE Product SET slug=? WHERE id=?", [uniqueSlug, p.id]);
      if (counter % 100 === 0) process.stdout.write('.');
    }
    console.log('\nSlug backfill complete.');

    // 3. Ensure Attributes
    console.log('--- Ensuring Attributes ---');
    const attributes = [
      'DOT',
      'Hız Endeksi', 
      'Yük Endeksi',
      'Konum', // Ön / Arka
      'Tip',   // Tubeless / Tube Type
      'Lastik Ölçüsü' // Should exist, but ensure
    ];

    for (const attr of attributes) {
      const [[existing]] = await pool.query("SELECT id FROM Attribute WHERE name=?", [attr]);
      if (!existing) {
        console.log(`Creating attribute: ${attr}`);
        await pool.query("INSERT INTO Attribute (name, type) VALUES (?, 'text')", [attr]);
      } else {
        // console.log(`Attribute exists: ${attr}`);
      }
    }
    console.log('Attributes checked.');

    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}

run();
