
const { pool } = require('../db');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../logger');

const DATA_FILE = path.join(__dirname, '../../data/cms_data.json');

// Helper to ensure data directory and file exist
async function ensureDataFile() {
    try {
        await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
        try {
            await fs.access(DATA_FILE);
        } catch {
            const initialData = {
                pages: [
                    { id: 1, title: 'Hakkımızda', slug: 'hakkimizda', content: '<h2>Hakkımızda</h2><p>Biz kimiz...</p>', is_active: 1 },
                    { id: 2, title: 'İletişim', slug: 'iletisim', content: '<h2>İletişim</h2><p>Adresimiz...</p>', is_active: 1 }
                ],
                banners: [
                    { id: 1, title: 'Ana Slider 1', image_url: 'https://placehold.co/1200x400', link_url: '#', display_order: 1, is_active: 1 }
                ],
                menus: [
                    { id: 1, title: 'Anasayfa', url: '/', menu_type: 'header', display_order: 1 },
                    { id: 2, title: 'Ürünler', url: '/products', menu_type: 'header', display_order: 2 }
                ],
                settings: {
                    site_title: 'Ahmet P Motor',
                    maintenance_mode: '0'
                },
                themes: [
                    { id: 1, name: 'default', is_active: 1, config_json: { primary: "#3b82f6" } }
                ]
            };
            await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        }
    } catch (e) {
        logger.error('CMS File Init Error:', e.message);
    }
}

// Generic DB or JSON fallback helper
async function dbOrJson(query, params, jsonKey) {
    try {
        const [rows] = await pool.query(query, params);
        return rows;
    } catch (e) {
        // logger.warn(`DB Error (${query.substring(0, 50)}...), falling back to JSON: ${e.message}`);
        await ensureDataFile();
        const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
        return data[jsonKey] || [];
    }
}

class CmsService {
    // --- SETTINGS ---
    async getSettings() {
        try {
            const [rows] = await pool.query("SELECT * FROM SiteSetting");
            const settings = {};
            rows.forEach(r => settings[r.setting_key] = r.setting_value);
            // If empty in DB, return empty obj (controller handles defaults)
            return settings;
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            return data.settings || {};
        }
    }

    async saveSettings(settingsObj) {
        try {
            for (const [key, value] of Object.entries(settingsObj)) {
                if (value !== undefined) {
                    await pool.query("INSERT INTO SiteSetting (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?", [key, value, value]);
                }
            }
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            data.settings = { ...data.settings, ...settingsObj };
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    // --- THEMES ---
    async getThemes() {
        return await dbOrJson("SELECT * FROM Theme", [], 'themes');
    }

    async activateTheme(themeId) {
        try {
            await pool.query("UPDATE Theme SET is_active = 0");
            await pool.query("UPDATE Theme SET is_active = 1 WHERE id = ?", [themeId]);
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            if (data.themes) {
                data.themes.forEach(t => t.is_active = (t.id == themeId ? 1 : 0));
                await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
            }
        }
    }

    // --- PAGES ---
    async getPages() {
        return await dbOrJson("SELECT * FROM Page ORDER BY title", [], 'pages');
    }

    async getPage(id) {
        try {
            const [rows] = await pool.query("SELECT * FROM Page WHERE id = ?", [id]);
            return rows[0];
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            return data.pages.find(p => p.id == id);
        }
    }

    async savePage(page) {
        try {
            if (page.id) {
                await pool.query("UPDATE Page SET title=?, slug=?, content=?, is_active=? WHERE id=?", 
                    [page.title, page.slug, page.content, page.is_active, page.id]);
            } else {
                await pool.query("INSERT INTO Page (title, slug, content, is_active) VALUES (?, ?, ?, ?)", 
                    [page.title, page.slug, page.content, page.is_active]);
            }
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            if (page.id) {
                const idx = data.pages.findIndex(p => p.id == page.id);
                if (idx !== -1) data.pages[idx] = { ...data.pages[idx], ...page };
            } else {
                page.id = Date.now();
                data.pages.push(page);
            }
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    async deletePage(id) {
        try {
            await pool.query("DELETE FROM Page WHERE id = ?", [id]);
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            data.pages = data.pages.filter(p => p.id != id);
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    // --- BANNERS ---
    async getBanners() {
        return await dbOrJson("SELECT * FROM Banner ORDER BY display_order", [], 'banners');
    }

    async saveBanner(banner) {
        try {
             if (banner.id) {
                await pool.query("UPDATE Banner SET title=?, image_url=?, link_url=?, display_order=?, is_active=? WHERE id=?", 
                    [banner.title, banner.image_url, banner.link_url, banner.display_order, banner.is_active, banner.id]);
            } else {
                await pool.query("INSERT INTO Banner (title, image_url, link_url, display_order, is_active) VALUES (?, ?, ?, ?, ?)", 
                    [banner.title, banner.image_url, banner.link_url, banner.display_order, banner.is_active]);
            }
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
             if (banner.id) {
                const idx = data.banners.findIndex(b => b.id == banner.id);
                if (idx !== -1) data.banners[idx] = { ...data.banners[idx], ...banner };
            } else {
                banner.id = Date.now();
                data.banners.push(banner);
            }
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    async deleteBanner(id) {
        try {
            await pool.query("DELETE FROM Banner WHERE id = ?", [id]);
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            data.banners = data.banners.filter(b => b.id != id);
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    // --- MENUS ---
    async getMenus() {
        return await dbOrJson("SELECT * FROM SiteMenu ORDER BY menu_type, display_order", [], 'menus');
    }

    async saveMenu(menu) {
        try {
            if (menu.id) {
                await pool.query("UPDATE SiteMenu SET title=?, url=?, menu_type=?, display_order=? WHERE id=?", 
                    [menu.title, menu.url, menu.menu_type, menu.display_order, menu.id]);
            } else {
                await pool.query("INSERT INTO SiteMenu (title, url, menu_type, display_order) VALUES (?, ?, ?, ?)", 
                    [menu.title, menu.url, menu.menu_type, menu.display_order]);
            }
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            if (menu.id) {
                const idx = data.menus.findIndex(m => m.id == menu.id);
                if (idx !== -1) data.menus[idx] = { ...data.menus[idx], ...menu };
            } else {
                menu.id = Date.now();
                data.menus.push(menu);
            }
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }

    async deleteMenu(id) {
        try {
            await pool.query("DELETE FROM SiteMenu WHERE id = ?", [id]);
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            data.menus = data.menus.filter(m => m.id != id);
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        }
    }
}

module.exports = new CmsService();
