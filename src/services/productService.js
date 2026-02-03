const { pool } = require('../db');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../logger');

const DATA_FILE = path.join(__dirname, '../../data/products.json');

async function ensureDataFile() {
    try {
        await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
        try {
            await fs.access(DATA_FILE);
        } catch {
            // Initial Mock Data
            const initialData = {
                products: Array.from({ length: 10 }, (_, i) => ({
                    id: i + 1,
                    name: `Mock Product ${i + 1}`,
                    sku: `MCK-${100 + i}`,
                    price_usd: (Math.random() * 100).toFixed(2),
                    stock: Math.floor(Math.random() * 50),
                    availability_status: i % 2 === 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
                    is_active: 1,
                    description: 'Mock Description',
                    brand_id: 1,
                    type_id: 1,
                    meta_title: '',
                    meta_description: '',
                    slug: `mock-product-${i+1}`,
                    image_url: '',
                    incoming_eta: null
                })),
                attributes: [], // { product_id, key, value }
                brands: [
                    {id: 1, name: 'Yamaha'}, {id: 2, name: 'Honda'}, {id: 3, name: 'Suzuki'}, 
                    {id: 4, name: 'Kawasaki'}, {id: 5, name: 'BMW'}
                ],
                types: [
                    {id: 1, name: 'Yedek Parça'}, {id: 2, name: 'Aksesuar'}, 
                    {id: 3, name: 'Giyim'}, {id: 4, name: 'Bakım'}, {id: 5, name: 'Lastik'}
                ]
            };
            await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        }
    } catch (e) {
        logger.error('Product File Init Error:', e.message);
    }
}

class ProductService {
    async getAll(page = 1, limit = 50, q = '') {
        const offset = (page - 1) * limit;
        try {
            const query = q ? `SELECT * FROM Product WHERE name LIKE ? OR sku LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?` : `SELECT * FROM Product ORDER BY id DESC LIMIT ? OFFSET ?`;
            const params = q ? [`%${q}%`, `%${q}%`, limit, offset] : [limit, offset];
            const [rows] = await pool.query(query, params);
            
            const countQuery = q ? `SELECT COUNT(*) as count FROM Product WHERE name LIKE ? OR sku LIKE ?` : `SELECT COUNT(*) as count FROM Product`;
            const countParams = q ? [`%${q}%`, `%${q}%`] : [];
            const [[{ count }]] = await pool.query(countQuery, countParams);
            
            return { rows, count };
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            let rows = data.products || [];
            if (q) {
                const lowerQ = q.toLowerCase();
                rows = rows.filter(p => p.name.toLowerCase().includes(lowerQ) || p.sku.toLowerCase().includes(lowerQ));
            }
            // Sort by ID desc
            rows.sort((a, b) => b.id - a.id);
            const count = rows.length;
            rows = rows.slice(offset, offset + limit);
            return { rows, count };
        }
    }

    async getById(id) {
        try {
            const [rows] = await pool.query("SELECT * FROM Product WHERE id=?", [id]);
            if (rows.length > 0) {
                const product = rows[0];
                // Fetch attributes
                try {
                    const [attrRows] = await pool.query(`
                        SELECT a.name as attr_key, pav.value as attr_value 
                        FROM ProductAttributeValue pav 
                        JOIN Attribute a ON pav.attribute_id = a.id 
                        WHERE pav.product_id = ?
                    `, [id]);
                    product.attributes = attrRows;
                } catch(e) {}
                return product;
            }
            return null;
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            const product = data.products.find(p => p.id == id);
            if (product) {
                product.attributes = (data.attributes || [])
                    .filter(a => a.product_id == id)
                    .map(a => ({ attr_key: a.key, attr_value: a.value }));
            }
            return product;
        }
    }

    async save(productData) {
        try {
            // Try DB save
            const { 
                id, name, sku, brand_id, type_id, description, is_active, 
                price_usd, stock, availability_status, incoming_eta,
                slug, meta_title, meta_description, image_url,
                attributes // Array of {key, value}
            } = productData;

            if (id) {
                // Update
                let query = `UPDATE Product SET name=?, sku=?, brand_id=?, type_id=?, description=?, is_active=?, price_usd=?, stock=?, availability_status=?, incoming_eta=?, slug=?, meta_title=?, meta_description=?`;
                const params = [name, sku, brand_id, type_id, description, is_active, price_usd, stock, availability_status, incoming_eta, slug, meta_title, meta_description];
                if (image_url) {
                    query += `, image_url=?`;
                    params.push(image_url);
                }
                query += ` WHERE id=?`;
                params.push(id);
                await pool.query(query, params);
                
                // Attributes
                await pool.query("DELETE FROM ProductAttributeValue WHERE product_id=?", [id]);
                if (attributes && attributes.length > 0) {
                    for (const attr of attributes) {
                        await pool.query("INSERT IGNORE INTO Attribute (name, type) VALUES (?, 'text')", [attr.key]);
                        const [res] = await pool.query("SELECT id FROM Attribute WHERE name=?", [attr.key]);
                        if (res.length) {
                            await pool.query("INSERT INTO ProductAttributeValue (product_id, attribute_id, value) VALUES (?, ?, ?)", [id, res[0].id, attr.value]);
                        }
                    }
                }
            } else {
                // Insert
                const [res] = await pool.query(`
                    INSERT INTO Product (name, sku, brand_id, type_id, description, is_active, price_usd, stock, availability_status, incoming_eta, slug, meta_title, meta_description, image_url)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [name, sku, brand_id, type_id, description, is_active, price_usd, stock, availability_status, incoming_eta, slug, meta_title, meta_description, image_url || '']);
                const newId = res.insertId;
                
                // Attributes
                if (attributes && attributes.length > 0) {
                    for (const attr of attributes) {
                        await pool.query("INSERT IGNORE INTO Attribute (name, type) VALUES (?, 'text')", [attr.key]);
                        const [res] = await pool.query("SELECT id FROM Attribute WHERE name=?", [attr.key]);
                        if (res.length) {
                            await pool.query("INSERT INTO ProductAttributeValue (product_id, attribute_id, value) VALUES (?, ?, ?)", [newId, res[0].id, attr.value]);
                        }
                    }
                }
            }
        } catch (e) {
            logger.warn('DB Save failed, falling back to JSON: ' + e.message);
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            
            const p = { ...productData };
            // Clean up attributes from main object for JSON storage
            const attrs = p.attributes || [];
            delete p.attributes;

            if (p.id) {
                const idx = data.products.findIndex(x => x.id == p.id);
                if (idx !== -1) {
                    // Update existing, preserving fields not in p if any
                    data.products[idx] = { ...data.products[idx], ...p };
                    if (p.image_url) data.products[idx].image_url = p.image_url;
                }
            } else {
                p.id = (data.products.length > 0 ? Math.max(...data.products.map(x => x.id)) : 0) + 1;
                data.products.push(p);
            }

            // Save attributes to separate array
            data.attributes = data.attributes || [];
            // Remove old attributes for this product
            data.attributes = data.attributes.filter(a => a.product_id != p.id);
            // Add new
            attrs.forEach(a => {
                data.attributes.push({ product_id: p.id, key: a.key, value: a.value });
            });

            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    async delete(id) {
        try {
            await pool.query("DELETE FROM Product WHERE id=?", [id]);
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            data.products = data.products.filter(p => p.id != id);
            data.attributes = (data.attributes || []).filter(a => a.product_id != id);
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    async getBrands() {
        // Return static or from DB
        return [
            {id: 1, name: 'Yamaha'}, {id: 2, name: 'Honda'}, {id: 3, name: 'Suzuki'}, 
            {id: 4, name: 'Kawasaki'}, {id: 5, name: 'BMW'}
        ];
    }

    async getTypes() {
        return [
            {id: 1, name: 'Yedek Parça'}, {id: 2, name: 'Aksesuar'}, 
            {id: 3, name: 'Giyim'}, {id: 4, name: 'Bakım'}, {id: 5, name: 'Lastik'}
        ];
    }
}

module.exports = new ProductService();
