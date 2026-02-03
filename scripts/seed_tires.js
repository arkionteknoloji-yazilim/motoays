const { pool } = require('../src/db');

async function seedTires() {
  try {
    console.log('Starting Tire Category Seeding...');

    // 1. Find "Lastik" root category
    const [[lastik]] = await pool.query("SELECT id FROM Category WHERE name='Lastik' AND type='PART'");
    if (!lastik) {
      console.log('Creating root "Lastik" category...');
      await pool.query("INSERT INTO Category (name, type, sort_order) VALUES ('Lastik', 'PART', 80)");
    }
    const [[root]] = await pool.query("SELECT id FROM Category WHERE name='Lastik' AND type='PART'");
    const rootId = root.id;
    console.log(`Root "Lastik" ID: ${rootId}`);

    // 2. Clear existing children of Lastik (optional, but safer for re-runs to avoid dupes if names differ)
    // We will just check existence before adding to be safe/incremental.
    
    // 3. Define Hierarchy
    // Structure: Size -> Type -> Compatible Models (Sample)
    const sizes = [
      '17 inç', '18 inç', '19 inç', // Grouping by rim size first might be better, but user said "Ölçü" (Size)
      '120/70-17', '180/55-17', '190/50-17', '90/90-18', '110/80-19'
    ];

    const types = ['Street', 'Sport', 'Touring', 'Enduro', 'Off-Road', 'Scooter', 'Winter'];

    const sampleModels = ['Honda CBR 250R', 'Yamaha MT-07', 'Honda CRF 250L', 'Yamaha XMAX 250'];

    for (const size of sizes) {
      // Add Size Category
      let sizeId = await getOrCreateCategory(size, 'PART', rootId);
      console.log(`  Added/Found Size: ${size} (${sizeId})`);

      for (const type of types) {
        // Add Type Category under Size
        let typeId = await getOrCreateCategory(type, 'PART', sizeId);
        
        // Add "Uyumlu Modeller" container? Or just list models?
        // User said: "Lastik -> Ölçü -> Kullanım Tipi -> Uyumlu Modeller"
        // This implies a node named "Uyumlu Modeller" might exist, or just the models.
        // I will add a "Uyumlu Modeller" node to be explicit.
        let compatId = await getOrCreateCategory('Uyumlu Modeller', 'PART', typeId);

        // Add sample models under "Uyumlu Modeller"
        // We only add 1-2 examples to avoid explosion
        const randomModel = sampleModels[Math.floor(Math.random() * sampleModels.length)];
        await getOrCreateCategory(randomModel, 'PART', compatId);
      }
    }

    // 4. Also add "Ön Lastik" and "Arka Lastik" as explicit sub-categories if user wants them?
    // User said "Yanlış: Honda -> CBR -> Lastik".
    // He didn't forbid "Lastik -> Ön Lastik". But the "Correct" path didn't include it.
    // I will ensure they exist as direct children of Lastik too, for generic browsing, 
    // or maybe they should be Attributes. 
    // I'll leave existing ones alone if they exist.

    console.log('Tire seeding completed.');
  } catch (e) {
    console.error(e);
  } finally {
    process.exit();
  }
}

async function getOrCreateCategory(name, type, parentId) {
  const [[existing]] = await pool.query(
    "SELECT id FROM Category WHERE name=? AND type=? AND parent_id=? LIMIT 1",
    [name, type, parentId]
  );
  if (existing) return existing.id;

  const [res] = await pool.query(
    "INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, 0)",
    [name, type, parentId]
  );
  return res.insertId;
}

seedTires();
