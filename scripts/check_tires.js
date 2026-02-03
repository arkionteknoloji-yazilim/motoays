const { pool } = require('../src/db');
const dotenv = require('dotenv');
dotenv.config();

async function checkTires() {
  try {
    const [rows] = await pool.query("SELECT id, name, parent_id FROM Category WHERE type='PART'");
    
    // Find Lastik root
    const roots = rows.filter(r => r.name.toLowerCase().includes('lastik') && !r.parent_id);
    if (roots.length === 0) {
      // Maybe it's under something else?
      // Let's find any category with 'lastik' in name
      const anyLastik = rows.filter(r => r.name.toLowerCase().includes('lastik'));
      console.log('Categories with "lastik" in name:', anyLastik.map(c => `${c.name} (${c.id}) parent:${c.parent_id}`).join(', '));
      
      // Check hierarchy for one of them
      if (anyLastik.length > 0) {
        const parent = rows.find(r => r.id === anyLastik[0].parent_id);
        console.log(`Parent of ${anyLastik[0].name} is ${parent ? parent.name : 'null'}`);
      }
    } else {
      console.log('Root Lastik categories:', roots.map(r => r.name));
      // Check children
      for (const root of roots) {
        const children = rows.filter(r => r.parent_id === root.id);
        console.log(`Children of ${root.name}:`, children.map(c => c.name));
      }
    }

  } catch (e) {
    console.error(e);
  } finally {
    process.exit();
  }
}

checkTires();
