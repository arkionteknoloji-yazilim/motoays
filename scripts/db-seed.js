const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ahmetpmotor'
  });
  try {
    await conn.query(`INSERT INTO ExchangeRate(pair, rate, source, fetched_at) VALUES ('USDTRY', 33.50, 'seed', CURRENT_TIMESTAMP)`);
  } catch {}
  const categoriesType = ['Scooter','Motosiklet','Elektrikli Bisiklet','Bisiklet','Yedek Parça'];
  for (const name of categoriesType) {
    await conn.query(`INSERT INTO Category(name, type, sort_order, is_active) VALUES (?,?,?,1)`, [name, 'PRODUCT_TYPE', 10]);
  }
  const brands = ['HONDA','YAMAHA','SUZUKI','KUBA','MONDIAL','SYM','TVS'];
  for (const name of brands) {
    await conn.query(`INSERT INTO Category(name, type, sort_order, is_active) VALUES (?,?,?,1)`, [name, 'BRAND', 10]);
  }
  const products = [
    ['SKU1001','Scooter Ön Debriyaj Seti', 45.00, 'IN_STOCK'],
    ['SKU1002','100/90-18 TL MAXXIS MAXXPLORE', 35.00, 'IN_STOCK'],
    ['SKU1003','1.20x17 Ön Jant Rideit Nikel', 68.00, 'INCOMING'],
    ['SKU1004','VEXO Yağmurluk Alt-Üst L', 19.90, 'IN_STOCK'],
    ['SKU1005','Beat Kaporta Seti Gümüş', 120.00, 'PREORDER'],
    ['SKU1006','Dellarado Eldiven Siyah', 15.50, 'IN_STOCK'],
    ['SKU1007','Scooter Arka Fren Balata', 12.20, 'OUT_OF_STOCK'],
    ['SKU1008','CG Zincir Seti', 28.40, 'IN_STOCK'],
    ['SKU1009','KYMCO Far Camı', 22.00, 'IN_STOCK'],
    ['SKU1010','HONDA Activa 125 Lastik', 49.00, 'IN_STOCK']
  ];
  for (const p of products) {
    await conn.query(`INSERT INTO Product(sku,name,price_usd,availability_status,is_active) VALUES (?,?,?,?,1)
      ON DUPLICATE KEY UPDATE name=VALUES(name), price_usd=VALUES(price_usd), availability_status=VALUES(availability_status), is_active=VALUES(is_active)`, p);
  }
  const [brandRows] = await conn.query(`SELECT id FROM Category WHERE type='BRAND' LIMIT 3`);
  const [typeRows] = await conn.query(`SELECT id FROM Category WHERE type='PRODUCT_TYPE' LIMIT 3`);
  const [prodRows] = await conn.query(`SELECT id FROM Product LIMIT 10`);
  for (const pr of prodRows) {
    if (brandRows[0]) await conn.query(`INSERT IGNORE INTO ProductCategory(product_id, category_id) VALUES (?,?)`, [pr.id, brandRows[0].id]);
    if (typeRows[0]) await conn.query(`INSERT IGNORE INTO ProductCategory(product_id, category_id) VALUES (?,?)`, [pr.id, typeRows[0].id]);
  }
  try {
    const [wh] = await conn.query(`INSERT INTO Warehouse(name) VALUES ('Merkez Depo')`);
    const warehouseId = wh.insertId || 1;
    const [prods] = await conn.query(`SELECT id FROM Product LIMIT 10`);
    for (const p of prods) {
      await conn.query(`INSERT INTO Inventory(product_id, warehouse_id, qty_on_hand) VALUES (?,?,?) ON DUPLICATE KEY UPDATE qty_on_hand=VALUES(qty_on_hand)`, [p.id, warehouseId, 25]);
    }
  } catch {}
  await conn.query(`INSERT IGNORE INTO User(name,email,role,status) VALUES ('Admin','admin@example.com','admin','ACTIVE')`);
  await conn.query(`INSERT IGNORE INTO User(name,email,role,status) VALUES ('Sales Rep','rep@example.com','sales_rep','ACTIVE')`);
  await conn.query(`INSERT IGNORE INTO User(name,email,role,status) VALUES ('Dealer Demo','dealer@example.com','dealer','ACTIVE')`);
  await conn.query(`INSERT IGNORE INTO DealerAccount(title,type,status,default_discount_rate) VALUES ('DEMO BAYİ','MAIN','ACTIVE',5.00)`);
  const [[dRow]] = await conn.query(`SELECT id FROM DealerAccount WHERE title='DEMO BAYİ' LIMIT 1`);
  const [[repRow]] = await conn.query(`SELECT id FROM User WHERE email='rep@example.com' LIMIT 1`);
  if (dRow && repRow) await conn.query(`INSERT IGNORE INTO DealerSalesRep(dealer_id, sales_rep_user_id) VALUES (?,?)`, [dRow.id, repRow.id]);
  // Company bank accounts
  try {
    await conn.query(`INSERT INTO CompanyBankAccount(bank, branch, iban, is_active) VALUES 
      ('Garanti BBVA','Merkez','TR12 3456 7890 1234 5678 9012 34',1),
      ('Ziraat Bankası','Ankara','TR98 7654 3210 9876 5432 1098 76',1)
    `);
  } catch {}
  await conn.end();
  console.log('Seed completed');
}

run().catch(e => { console.error(e); process.exit(1); });
 
