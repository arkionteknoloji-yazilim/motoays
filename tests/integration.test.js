const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const { execFileSync, spawn } = require('child_process');
const request = require('supertest');

const TEST_DB = 'ahmetpmotor_test';
const TEST_PORT = 3100;
let serverProc;
let agent;

async function createTestDb() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  });
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
    await conn.query(`CREATE DATABASE \`${TEST_DB}\``);
  } finally {
    await conn.end();
  }
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'db-setup.js')], {
    env: { ...process.env, DB_NAME: TEST_DB }
  });
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'db-seed.js')], {
    env: { ...process.env, DB_NAME: TEST_DB }
  });
}

async function dropTestDb() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  });
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
  } finally {
    await conn.end();
  }
}

function startServer() {
  return new Promise((resolve, reject) => {
    serverProc = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
      env: { ...process.env, NODE_ENV: 'test', DB_NAME: TEST_DB, PORT: String(TEST_PORT) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let ready = false;
    const onData = (data) => {
      const s = String(data);
      if (!ready && s.includes(`http://localhost:${TEST_PORT}/`)) {
        ready = true;
        resolve();
      }
    };
    serverProc.stdout.on('data', onData);
    serverProc.stderr.on('data', onData);
    serverProc.on('error', reject);
  });
}

function stopServer() {
  if (serverProc) {
    serverProc.kill();
  }
}

beforeAll(async () => {
  await createTestDb();
  await startServer();
  agent = request.agent(`http://localhost:${TEST_PORT}`);
  await agent.get('/dev-login/admin').expect(302);
}, 60000);

afterAll(async () => {
  stopServer();
  await dropTestDb();
});

test('metrics endpoint returns payload', async () => {
  const res = await agent.get('/metrics').expect(200);
  expect(res.body).toHaveProperty('uptime_s');
  expect(typeof res.body.uptime_s).toBe('number');
});

test('admin products page is accessible after login', async () => {
  const res = await agent.get('/admin/products').expect(200);
  expect(String(res.text)).toContain('Ürün');
});

test('bulk image delete removes files for product', async () => {
  const dir = path.join(__dirname, '..', 'src', 'static', 'uploads', 'products');
  fs.mkdirSync(dir, { recursive: true });
  const id = 999;
  const files = [`${id}-a.jpg`, `${id}.png`, `other.jpg`];
  for (const f of files) fs.writeFileSync(path.join(dir, f), 'x');
  const res = await agent
    .post(`/admin/products/${id}/images/delete-bulk`)
    .type('form')
    .send({ names: [`${id}-a.jpg`, `${id}.png`] })
    .expect(302);
  expect(fs.existsSync(path.join(dir, `${id}-a.jpg`))).toBe(false);
  expect(fs.existsSync(path.join(dir, `${id}.png`))).toBe(false);
  expect(fs.existsSync(path.join(dir, `other.jpg`))).toBe(true);
});

test('catalog material filter renders with materials', async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: TEST_DB
  });
  const [attrIns] = await conn.query(`INSERT INTO Attribute(name) VALUES ('Malzeme')`);
  const [prodIns] = await conn.query(
    `INSERT INTO Product(sku,name,price_usd,availability_status,is_active) VALUES (?,?,?,?,?)`,
    ['TESTSKU', 'Test Ürün', 10.0, 'IN_STOCK', 1]
  );
  await conn.query(
    `INSERT INTO ProductAttributeValue(product_id, attribute_id, value) VALUES (?,?,?)`,
    [prodIns.insertId, attrIns.insertId, 'Alüminyum']
  );
  await conn.end();
  const res = await agent.get('/catalog').expect(200);
  expect(String(res.text)).toContain('Alüminyum');
});

test('api products xml returns valid xml', async () => {
  const res = await agent.get('/api/products.xml').expect(200);
  expect(res.headers['content-type']).toMatch(/xml/);
  expect(res.text).toContain('<products>');
  expect(res.text).toContain('<product>');
  expect(res.text).toContain('<id>');
  expect(res.text).toContain('<name>');
});

