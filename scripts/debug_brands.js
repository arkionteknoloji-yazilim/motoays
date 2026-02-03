const { pool } = require('../src/db');
const dotenv = require('dotenv');
dotenv.config();

async function checkBrands() {
  try {
    const [rows] = await pool.query("SELECT id, name, parent_id FROM Category WHERE type='BRAND'");
    console.log(`Found ${rows.length} brand categories.`);
    
    const roots = rows.filter(r => !r.parent_id);
    console.log(`Root brands (Countries/Regions?): ${roots.length}`);
    roots.forEach(r => console.log(` - ${r.name} (${r.id})`));

    const brands = rows.filter(r => r.parent_id && roots.find(root => root.id === r.parent_id));
    console.log(`\nActual Brands (Level 2): ${brands.length}`);
    brands.slice(0, 10).forEach(b => console.log(` - ${b.name} (parent: ${b.parent_id})`));

    const submodels = rows.filter(r => r.parent_id && brands.find(brand => brand.id === r.parent_id));
    console.log(`\nModels (Level 3): ${submodels.length}`);
    submodels.slice(0, 10).forEach(m => console.log(` - ${m.name} (parent: ${m.parent_id})`));

  } catch (e) {
    console.error(e);
  } finally {
    process.exit();
  }
}

checkBrands();
