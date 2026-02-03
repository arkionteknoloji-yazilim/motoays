
require('dotenv').config();
const mysql = require('mysql2/promise');

async function seedTireProducts() {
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
    console.log('Seeding Tire Attributes and Products...');

    // 1. Ensure Attributes exist
    const attributes = ['DOT', 'Hız Endeksi', 'Yük Endeksi', 'Konum', 'Tip', 'Renk', 'Beden', 'Malzeme'];
    const attrIds = {};

    for (const name of attributes) {
      const [[exists]] = await pool.query('SELECT id FROM Attribute WHERE name=?', [name]);
      if (exists) {
        attrIds[name] = exists.id;
      } else {
        const [res] = await pool.query('INSERT INTO Attribute (name) VALUES (?)', [name]);
        attrIds[name] = res.insertId;
        console.log(`Created Attribute: ${name}`);
      }
    }

    // 2. Create a sample Tire Product
    // We need a category ID for "120/70-17" or similar.
    // Let's find one from the previous seed.
    const [[cat]] = await pool.query("SELECT id FROM Category WHERE name='120/70-17' LIMIT 1");
    const catId = cat ? cat.id : null;
    
    if (!catId) {
      console.log('Category 120/70-17 not found, skipping product creation (run seed_tires.js first?)');
      return;
    }

    const products = [
      {
        sku: 'TIRE-001',
        name: 'Michelin Pilot Road 4 120/70-17',
        price: 150.00,
        attrs: {
          'DOT': '2023',
          'Hız Endeksi': 'W',
          'Yük Endeksi': '58',
          'Konum': 'Ön',
          'Tip': 'Sport Touring'
        }
      },
      {
        sku: 'TIRE-002',
        name: 'Pirelli Diablo Rosso III 180/55-17',
        price: 180.00,
        attrs: {
          'DOT': '2024',
          'Hız Endeksi': 'W',
          'Yük Endeksi': '73',
          'Konum': 'Arka',
          'Tip': 'Sport'
        }
      },
      {
        sku: 'TIRE-003',
        name: 'Anlas Winter Grip 2 110/80-19',
        price: 120.00,
        attrs: {
          'DOT': '2023',
          'Hız Endeksi': 'V',
          'Yük Endeksi': '59',
          'Konum': 'Ön',
          'Tip': 'Winter'
        }
      }
    ];

    for (const p of products) {
      // Check if product exists
      const [[exists]] = await pool.query('SELECT id FROM Product WHERE sku=?', [p.sku]);
      let productId = exists ? exists.id : null;

      if (!productId) {
        const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const [res] = await pool.query(
          'INSERT INTO Product (sku, name, slug, price_usd, is_active, availability_status) VALUES (?, ?, ?, ?, 1, "IN_STOCK")',
          [p.sku, p.name, slug, p.price]
        );
        productId = res.insertId;
        console.log(`Created Product: ${p.name}`);
        
        // Link to Category
        await pool.query('INSERT IGNORE INTO ProductCategory (product_id, category_id) VALUES (?, ?)', [productId, catId]);
        
        // Add Inventory
        await pool.query('INSERT INTO Inventory (product_id, warehouse_id, qty_on_hand) VALUES (?, 1, 10)', [productId]);
      } else {
        console.log(`Product ${p.sku} already exists.`);
      }

      // Add Attributes
      for (const [key, val] of Object.entries(p.attrs)) {
        const aid = attrIds[key];
        if (aid) {
          await pool.query(
            'INSERT IGNORE INTO ProductAttributeValue (product_id, attribute_id, value) VALUES (?, ?, ?)',
            [productId, aid, val]
          );
        }
      }
    }

    console.log('Tire products seeded successfully.');

  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

seedTireProducts();
