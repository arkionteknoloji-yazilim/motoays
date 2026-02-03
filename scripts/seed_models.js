const { pool } = require('../src/db');
const dotenv = require('dotenv');
dotenv.config();

async function seedModels() {
  try {
    // 1. Find Honda ID
    const [[honda]] = await pool.query("SELECT id FROM Category WHERE name='Honda' AND type='BRAND'");
    if (!honda) {
      console.error("Honda brand not found. Run seed_full_data.js first.");
      return;
    }
    console.log("Honda ID:", honda.id);

    // 2. Insert Models
    const models = [
      { name: 'CBR 250R', parent_id: honda.id },
      { name: 'PCX 125', parent_id: honda.id },
      { name: 'CRF 250L', parent_id: honda.id },
      { name: 'Activa S', parent_id: honda.id }
    ];

    for (const m of models) {
      const [res] = await pool.query("INSERT INTO Category (name, type, parent_id) VALUES (?, 'BRAND', ?)", [m.name, m.parent_id]);
      const modelId = res.insertId;
      console.log(`Added Model: ${m.name} (${modelId})`);

      // 3. Insert Years for each model
      const years = ['2011-2014', '2015-2017', '2018-2020', '2021-2024'];
      for (const y of years) {
        await pool.query("INSERT INTO Category (name, type, parent_id) VALUES (?, 'BRAND', ?)", [y, modelId]);
        console.log(`  Added Year: ${y}`);
      }
    }

    console.log("Models and years seeded successfully.");

  } catch (e) {
    console.error(e);
  } finally {
    process.exit();
  }
}

seedModels();
