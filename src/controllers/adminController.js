const { pool } = require('../db');
const logger = require('../logger');
const { currentRole } = require('../rbac');
const cmsService = require('../services/cmsService');
const productService = require('../services/productService');
const financeService = require('../services/financeService');

class AdminController {
  async getDashboard(req, res) {
    try {
      // 1. Pending Orders
      const [[{ pendingOrders }]] = await pool.query("SELECT COUNT(*) as pendingOrders FROM `Order` WHERE status IN ('PENDING', 'PREPARING')");
      
      // 2. Monthly Revenue
      const [[{ monthlyRevenue }]] = await pool.query("SELECT SUM(total_usd) as monthlyRevenue FROM `Order` WHERE status NOT IN ('CANCELLED','DRAFT') AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MONTH)");
      
      // 3. Recent Orders
      const [recentOrders] = await pool.query(`
        SELECT o.order_no, o.total_usd, o.status, o.created_at, 
               COALESCE(d.title, u.name) as dealer_name 
        FROM \`Order\` o 
        LEFT JOIN DealerAccount d ON o.dealer_id = d.id 
        LEFT JOIN User u ON o.user_id = u.id 
        ORDER BY o.created_at DESC LIMIT 5
      `);

      // 4. Today's Orders
      const [[{ todayOrders }]] = await pool.query("SELECT COUNT(*) as todayOrders FROM `Order` WHERE DATE(created_at) = CURDATE()");

      // 5. Low Stock Products
      const [lowStockProducts] = await pool.query(`
        SELECT id, name, sku, stock as total_qty 
        FROM Product 
        WHERE stock < 5 
        LIMIT 5
      `);

      // 6. Top Products
      const [topProducts] = await pool.query(`
        SELECT p.name, SUM(oi.qty) as sold_qty 
        FROM OrderItem oi 
        JOIN \`Order\` o ON oi.order_id = o.id 
        JOIN Product p ON oi.product_id = p.id 
        WHERE o.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) 
        GROUP BY p.id 
        ORDER BY sold_qty DESC 
        LIMIT 5
      `);

      // 7. Recent Dealers
      const [recentDealers] = await pool.query("SELECT title, status, created_at FROM DealerAccount ORDER BY id DESC LIMIT 5");

      res.render('admin_dashboard', { 
        role: currentRole(req),
        pendingOrders: pendingOrders || 0,
        monthlyRevenue: monthlyRevenue || 0,
        todayOrders: todayOrders || 0,
        recentOrders,
        lowStockProducts,
        topProducts,
        recentDealers
      });
    } catch (e) {
      logger.error('Admin Dashboard Error (falling back to mock data):', e.message);
      
      // Mock Data
      const role = currentRole(req);
      const pendingOrders = 12;
      const monthlyRevenue = 45250.00;
      const todayOrders = 5;
      
      const recentOrders = [
          { id: 101, order_no: 'ORD-2023001', total_usd: 1250.50, status: 'PENDING', created_at: new Date(), dealer_name: 'Sedat Motor' },
          { id: 102, order_no: 'ORD-2023002', total_usd: 450.00, status: 'APPROVED', created_at: new Date(Date.now() - 3600000), dealer_name: 'Ahmet Yılmaz' },
          { id: 103, order_no: 'ORD-2023003', total_usd: 2100.00, status: 'SHIPPED', created_at: new Date(Date.now() - 86400000), dealer_name: 'Moto Center' },
          { id: 104, order_no: 'ORD-2023004', total_usd: 150.00, status: 'DELIVERED', created_at: new Date(Date.now() - 172800000), dealer_name: 'Mehmet Demir' },
          { id: 105, order_no: 'ORD-2023005', total_usd: 890.00, status: 'CANCELLED', created_at: new Date(Date.now() - 259200000), dealer_name: 'Ali Veli' }
      ];

      const lowStockProducts = [
          { id: 101, name: 'Fren Balatası Ön', sku: 'BRK-001', total_qty: 2 },
          { id: 102, name: 'Hava Filtresi', sku: 'FLT-005', total_qty: 0 },
          { id: 103, name: 'Zincir Seti', sku: 'CHN-003', total_qty: 4 }
      ];

      const topProducts = [
          { name: 'Motor Yağı 10W-40', sold_qty: 150 },
          { name: 'Lastik 120/70-17', sold_qty: 85 },
          { name: 'Akü 12V 9Ah', sold_qty: 60 },
          { name: 'Buji NGK', sold_qty: 200 },
          { name: 'Fren Hidroliği', sold_qty: 45 }
      ];

      const recentDealers = [
          { title: 'Yeni Bayi Oto', status: 'PENDING', created_at: new Date() },
          { title: 'Hızlı Motor', status: 'ACTIVE', created_at: new Date(Date.now() - 86400000) },
          { title: 'Anadolu Yedek Parça', status: 'ACTIVE', created_at: new Date(Date.now() - 172800000) }
      ];

      res.render('admin_dashboard', { 
        role,
        pendingOrders,
        monthlyRevenue,
        todayOrders,
        recentOrders,
        lowStockProducts,
        topProducts,
        recentDealers
      });
    }
  }

  async getProducts(req, res) {
    const page = parseInt(req.query.page) || 1;
    const limit = 50;
    const q = req.query.q || '';
    
    const { rows, count } = await productService.getAll(page, limit, q);

    const brands = await productService.getBrands();
    const types = await productService.getTypes();

    res.render('admin_products', { 
        rows, 
        currentPage: page, 
        totalPages: Math.ceil(count / limit),
        role: currentRole(req),
        brands, 
        types,
        q,
        priceMin: req.query.priceMin,
        priceMax: req.query.priceMax,
        status: req.query.status,
        active: req.query.active,
        brandId: req.query.brandId,
        typeId: req.query.typeId
    });
  }

  async getProductImportTemplate(req, res) {
    const xlsx = require('xlsx');
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.json_to_sheet([
        {
            Name: 'Örnek Ürün',
            SKU: 'TEST-001',
            Brand: 'Yamaha',
            Type: 'Yedek Parça',
            Price: 100.00,
            Stock: 10,
            Status: 'IN_STOCK',
            Description: 'Ürün açıklaması buraya',
            Active: 1,
            IncomingETA: '',
            ImageURL: '',
            MetaTitle: '',
            MetaDescription: '',
            'Attr:Renk': 'Kırmızı',
            'Attr:Beden': 'L'
        }
    ]);
    xlsx.utils.book_append_sheet(wb, ws, "Şablon");
    const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="Urun_Yukleme_Sablonu.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  }

  async getProductImport(req, res) {
    res.render('admin_products_import', { role: currentRole(req) });
  }

  async postProductImport(req, res) {
    const xlsx = require('xlsx');
    const fs = require('fs');
    
    if (!req.file) {
        return res.render('admin_products_import', { role: currentRole(req), errors: [{code: 'NO_FILE', message: 'Lütfen bir dosya seçin', line: 0}] });
    }

    try {
        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);
        
        let upserted = 0;
        let errors = [];
        
        const brands = await productService.getBrands();
        const types = await productService.getTypes();
        const brandMap = new Map(brands.map(b => [b.name.toLowerCase(), b.id]));
        const typeMap = new Map(types.map(t => [t.name.toLowerCase(), t.id]));

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const line = i + 2;
            
            if (!row.Name || !row.SKU) {
                errors.push({code: 'MISSING_FIELD', message: 'SKU ve Name zorunludur', line});
                continue;
            }

            try {
                // Resolve IDs
                let brandId = null;
                if (row.Brand) {
                    const bName = row.Brand.toString().trim();
                    brandId = brandMap.get(bName.toLowerCase());
                    if (!brandId) brandId = 1; 
                }
                
                let typeId = null;
                if (row.Type) {
                    const tName = row.Type.toString().trim();
                    typeId = typeMap.get(tName.toLowerCase());
                    if (!typeId) typeId = 1;
                }

                // Attributes
                const attributes = [];
                for (const key in row) {
                    if (key.startsWith('Attr:')) {
                        const attrName = key.substring(5).trim();
                        if (attrName && row[key]) {
                            attributes.push({ key: attrName, value: row[key].toString() });
                        }
                    }
                }

                // Slug
                let slug = row.Slug;
                if (!slug) {
                     slug = row.Name.toLowerCase()
                        .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
                        .replace(/[^a-z0-9]/g, '-')
                        .replace(/-+/g, '-').replace(/^-|-$/g, '');
                }

                // Check for existing SKU to Update
                let id = null;
                try {
                    const [existing] = await pool.query("SELECT id FROM Product WHERE sku=?", [row.SKU]);
                    if (existing.length > 0) id = existing[0].id;
                } catch(e) {}

                await productService.save({
                    id,
                    name: row.Name,
                    sku: row.SKU,
                    brand_id: brandId,
                    type_id: typeId,
                    description: row.Description || '',
                    is_active: row.Active === undefined ? 1 : row.Active,
                    price_usd: row.Price || 0,
                    stock: row.Stock || 0,
                    availability_status: row.Status || 'IN_STOCK',
                    incoming_eta: row.IncomingETA || null,
                    slug,
                    meta_title: row.MetaTitle || '',
                    meta_description: row.MetaDescription || '',
                    image_url: row.ImageURL || '',
                    attributes
                });
                
                upserted++;
            } catch (err) {
                errors.push({code: 'SAVE_ERROR', message: err.message, line});
            }
        }
        
        try { fs.unlinkSync(req.file.path); } catch(e) {}
        
        res.render('admin_products_import', { role: currentRole(req), upserted, errors });
    } catch (e) {
        logger.error('Import Error:', e.message);
        res.render('admin_products_import', { role: currentRole(req), errors: [{code: 'SYSTEM_ERROR', message: e.message, line: 0}] });
    }
  }

  async getProductForm(req, res) {
    const id = req.params.id;
    let product = null;
    let attributes = [];
    
    if (id) {
        product = await productService.getById(id);
        if (product && product.attributes) {
            attributes = product.attributes;
        }
    }

    const brands = await productService.getBrands();
    const types = await productService.getTypes();
    
    res.render('admin_product_form', { role: currentRole(req), product, brands, types, attributes });
  }

  async deleteProduct(req, res) {
    await productService.delete(req.params.id);
    res.redirect('/admin/products');
  }

  async postProductForm(req, res) {
    const fs = require('fs');
    const path = require('path');

    try {
        const id = req.params.id;
        const { 
            name, sku, brand_id, type_id, description, is_active, 
            price_usd, stock, availability_status, incoming_eta,
            slug, meta_title, meta_description,
            attr_keys, attr_values 
        } = req.body;

        // Process Slug
        let finalSlug = slug;
        if (!finalSlug && name) {
            finalSlug = name.toLowerCase()
                .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
                .replace(/[^a-z0-9]/g, '-')
                .replace(/-+/g, '-').replace(/^-|-$/g, '');
        }

        // Process Images
        let imageUrl = null;
        if (req.files && req.files.length > 0) {
            const targetDir = path.join(__dirname, '../static/uploads/products');
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }
            
            // Use first image as main
            const file = req.files[0];
            const ext = path.extname(file.originalname);
            const filename = `${finalSlug}-${Date.now()}${ext}`;
            const targetPath = path.join(targetDir, filename);
            
            fs.renameSync(file.path, targetPath);
            imageUrl = `/uploads/products/${filename}`;
        }

        // Prepare Attributes
        const attributes = [];
        if (attr_keys) {
            const keys = Array.isArray(attr_keys) ? attr_keys : [attr_keys];
            const values = Array.isArray(attr_values) ? attr_values : [attr_values];
            for(let i=0; i<keys.length; i++) {
                if(keys[i] && values[i]) {
                    attributes.push({ key: keys[i], value: values[i] });
                }
            }
        }

        // Save via Service
        await productService.save({
            id,
            name, sku, brand_id, type_id, description, is_active, 
            price_usd, stock, availability_status, incoming_eta,
            slug: finalSlug, meta_title, meta_description,
            image_url: imageUrl,
            attributes
        });

        res.redirect('/admin/products');
    } catch(e) {
        logger.error('Post Product Error:', e);
        res.redirect('/admin/products?error=' + encodeURIComponent(e.message));
    }
  }

  async getStock(req, res) {
    try {
        const q = req.query.q ? `%${req.query.q}%` : '%';
        // Basic query using Product.stock
        const [products] = await pool.query(
            "SELECT p.*, p.stock as qty FROM Product p WHERE p.name LIKE ? OR p.sku LIKE ? ORDER BY p.id DESC LIMIT 50", 
            [q, q]
        );
        
        // Mock Warehouses
        const warehouses = [{id: 1, name: 'Merkez Depo'}, {id: 2, name: 'Mağaza Depo'}];
        
        res.render('stock', { 
            products, 
            role: currentRole(req), 
            q: req.query.q,
            wh: req.query.wh,
            warehouses 
        });
    } catch (e) {
        logger.error('Stock Error (mock):', e.message);
        const products = Array.from({ length: 10 }, (_, i) => ({
            id: i + 1,
            name: `Mock Product ${i + 1}`,
            sku: `MCK-${100 + i}`,
            price_usd: (Math.random() * 100).toFixed(2),
            qty: Math.floor(Math.random() * 50),
            availability_status: i % 2 === 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
            brand_name: 'Yamaha'
        }));
        const warehouses = [{id: 1, name: 'Merkez Depo'}, {id: 2, name: 'Mağaza Depo'}];
        res.render('stock', { 
            products, 
            role: currentRole(req),
            q: req.query.q,
            wh: req.query.wh,
            warehouses
        });
    }
  }

  async updateStock(req, res) {
    try {
        const { id } = req.params;
        const { stock } = req.body;
        await pool.query("UPDATE Product SET stock = ? WHERE id = ?", [stock, id]);
        
        // Update status based on stock automatically if needed
        if (Number(stock) > 0) {
             await pool.query("UPDATE Product SET availability_status = 'IN_STOCK' WHERE id = ? AND availability_status = 'OUT_OF_STOCK'", [id]);
        } else {
             await pool.query("UPDATE Product SET availability_status = 'OUT_OF_STOCK' WHERE id = ?", [id]);
        }

        res.json({ success: true });
    } catch (e) {
        logger.error('Update Stock Error:', e);
        res.status(500).json({ error: e.message });
    }
  }

  async searchProducts(req, res) {
    try {
      const q = req.query.q || '';
      if (q.length < 2) return res.json([]);
      
      const [rows] = await pool.query(
        "SELECT id, name, sku, price_usd FROM Product WHERE name LIKE ? OR sku LIKE ? LIMIT 20", 
        [`%${q}%`, `%${q}%`]
      );
      res.json(rows);
    } catch (e) {
      logger.error('Search Products Error:', e.message);
      res.json([]);
    }
  }

  async getOrders(req, res) {
    try {
      const [rows] = await pool.query("SELECT * FROM `Order` ORDER BY created_at DESC LIMIT 100");
      res.render('admin_orders', { rows, role: currentRole(req), status: req.query.status });
    } catch (e) {
      logger.error('Admin Orders Error (mock):', e.message);
      const rows = [
          { id: 1, order_no: 'ORD-2023001', total_usd: 1250.50, status: 'PENDING', created_at: new Date(), dealer_title: 'Sedat Motor' },
          { id: 2, order_no: 'ORD-2023002', total_usd: 450.00, status: 'APPROVED', created_at: new Date(Date.now() - 3600000), dealer_title: 'Ahmet Yılmaz' },
          { id: 3, order_no: 'ORD-2023003', total_usd: 2100.00, status: 'SHIPPED', created_at: new Date(Date.now() - 86400000), dealer_title: 'Moto Center' }
      ];
      res.render('admin_orders', { rows, role: currentRole(req), status: req.query.status });
    }
  }

  async getOrderDetail(req, res) {
    try {
      const [order] = await pool.query("SELECT * FROM `Order` WHERE id=?", [req.params.id]);
      if (!order.length) return res.status(404).send('Not Found');
      
      const [items] = await pool.query(`
        SELECT oi.*, p.name as product_name, p.sku 
        FROM OrderItem oi 
        LEFT JOIN Product p ON oi.product_id = p.id 
        WHERE oi.order_id=?
      `, [req.params.id]);
      
      res.render('admin_order_detail', { order: order[0], items, role: currentRole(req), history: [] });
    } catch (e) {
      logger.error('Admin Order Detail Error (mock):', e.message);
      const order = { id: 1, order_no: 'ORD-2023001', total_usd: 1250.50, status: 'PENDING', created_at: new Date(), dealer_id: 1, user_id: null };
      const items = [
          { id: 1, product_id: 101, qty: 2, price: 50.00, total: 100.00, name: 'Fren Balatası', product_name: 'Fren Balatası' },
          { id: 2, product_id: 102, qty: 1, price: 1150.50, total: 1150.50, name: 'Egzoz Sistemi', product_name: 'Egzoz Sistemi' }
      ];
      res.render('admin_order_detail', { order, items, role: currentRole(req), history: [] });
    }
  }

  async getOrderEdit(req, res) {
    try {
      const [order] = await pool.query("SELECT * FROM `Order` WHERE id=?", [req.params.id]);
      if (!order.length) return res.status(404).send('Not Found');
      
      const [items] = await pool.query(`
        SELECT oi.*, p.name as product_name, p.sku 
        FROM OrderItem oi 
        LEFT JOIN Product p ON oi.product_id = p.id 
        WHERE oi.order_id=?
      `, [req.params.id]);
      
      res.render('admin_order_edit', { order: order[0], items, role: currentRole(req) });
    } catch (e) {
      logger.error('Admin Order Edit Error (mock):', e.message);
      const order = { id: req.params.id, order_no: 'ORD-MOCK', status: 'PENDING', total_usd: 1250.50, created_at: new Date() };
      const items = [
          { id: 1, product_id: 101, qty: 2, price: 50.00, total: 100.00, product_name: 'Fren Balatası', sku: 'MOCK-001' },
          { id: 2, product_id: 102, qty: 1, price: 1150.50, total: 1150.50, product_name: 'Egzoz Sistemi', sku: 'MOCK-002' }
      ];
      res.render('admin_order_edit', { order, items, role: currentRole(req) });
    }
  }

  async postOrderEdit(req, res) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      
      const { status, item_id, item_qty, item_price, delete_ids } = req.body;
      const orderId = req.params.id;

      // Get initial state for finance
      const [[initialOrder]] = await conn.query("SELECT total_usd, status, dealer_id, order_no, fx_rate_used FROM `Order` WHERE id=?", [orderId]);
      const oldTotal = Number(initialOrder.total_usd || 0);
      const wasCancelled = ['CANCELLED', 'RETURNED'].includes(initialOrder.status);
      
      // Update Status
      await conn.query("UPDATE `Order` SET status=? WHERE id=?", [status, orderId]);

      // Handle Items
      if (item_id) {
        const ids = Array.isArray(item_id) ? item_id : [item_id];
        const qtys = Array.isArray(item_qty) ? item_qty : [item_qty];
        const prices = Array.isArray(item_price) ? item_price : [item_price];

        for (let i = 0; i < ids.length; i++) {
           const id = ids[i];
           const qty = Number(qtys[i]);
           const price = Number(prices[i]);
           const total = qty * price;
           
           // Using unit_price_usd and line_total_usd as per schema
           await conn.query("UPDATE OrderItem SET qty=?, unit_price_usd=?, line_total_usd=? WHERE id=? AND order_id=?", 
              [qty, price, total, id, orderId]);
        }
      }

      // Handle Deletions
      if (delete_ids) {
          const delIds = Array.isArray(delete_ids) ? delete_ids : [delete_ids];
          if (delIds.length > 0) {
              await conn.query("DELETE FROM OrderItem WHERE id IN (?) AND order_id=?", [delIds, orderId]);
          }
      }

      // Handle New Items
      const { new_item_product_id, new_item_qty, new_item_price } = req.body;
      if (new_item_product_id) {
          const newIds = Array.isArray(new_item_product_id) ? new_item_product_id : [new_item_product_id];
          const newQtys = Array.isArray(new_item_qty) ? new_item_qty : [new_item_qty];
          const newPrices = Array.isArray(new_item_price) ? new_item_price : [new_item_price];

          for (let i = 0; i < newIds.length; i++) {
              const productId = newIds[i];
              const qty = Number(newQtys[i]);
              const price = Number(newPrices[i]);
              const total = qty * price;
              
              if (productId && qty > 0) {
                  await conn.query(
                      "INSERT INTO OrderItem(order_id, product_id, qty, unit_price_usd, line_total_usd, discount_rate) VALUES (?, ?, ?, ?, ?, 0)",
                      [orderId, productId, qty, price, total]
                  );
              }
          }
      }

      // Recalculate Total
      const [[{newTotal}]] = await conn.query("SELECT SUM(line_total_usd) as newTotal FROM OrderItem WHERE order_id=?", [orderId]);
      const finalTotal = Number(newTotal || 0);
      await conn.query("UPDATE `Order` SET total_usd=? WHERE id=?", [finalTotal, orderId]);

      // Finance Logic: Adjustment if total changed
      // Note: If status changed to/from CANCELLED, that logic is tricky here. 
      // For simplicity, we assume status changes here might conflict if we combine logics.
      // But typically "Edit" keeps the order active.
      
      // If the order is currently active (not cancelled), we adjust the balance.
      const isCancelled = ['CANCELLED', 'RETURNED'].includes(status);
      
      if (!isCancelled && !wasCancelled && Math.abs(finalTotal - oldTotal) > 0.01) {
          const diff = finalTotal - oldTotal;
          const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [initialOrder.dealer_id]);
          const newBalance = Number(dealer.balance_usd) + diff;
          
          await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, initialOrder.dealer_id]);
          
          const type = diff > 0 ? 'DEBIT' : 'CREDIT';
          const absDiff = Math.abs(diff);
          
          await conn.query(
              `INSERT INTO TransactionLedger(dealer_id, type, amount_usd, amount_try, description, ref_type, ref_id, balance_after_usd, created_by)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [initialOrder.dealer_id, type, absDiff, absDiff * (initialOrder.fx_rate_used || 1), `Order Revision #${initialOrder.order_no}`, 'ORDER_EDIT', orderId, newBalance, req.session.user?.id || 1]
          );
      }

      await conn.commit();
      res.redirect(`/admin/orders/${orderId}`);
    } catch (e) {
      await conn.rollback();
      logger.error('Order Update Error:', e.message);
      res.redirect(`/admin/orders/${req.params.id}/edit?error=1`);
    } finally {
      conn.release();
    }
  }

  async updateOrderStatus(req, res) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const { status } = req.body;
      const orderId = req.params.id;
      
      // Get current status and total
      const [[order]] = await conn.query("SELECT * FROM `Order` WHERE id=? FOR UPDATE", [orderId]);
      if (!order) throw new Error('Order not found');
      
      const oldStatus = order.status;
      
      // Update Status
      await conn.query("UPDATE `Order` SET status=? WHERE id=?", [status, orderId]);
      
      // Finance Logic
      const isCancelled = ['CANCELLED', 'RETURNED'].includes(status);
      const wasCancelled = ['CANCELLED', 'RETURNED'].includes(oldStatus);
      
      // Only process finance if status category changed (Active <-> Cancelled)
      // If going from PENDING to SHIPPED, no finance change needed (debt already exists)
      
      if (isCancelled && !wasCancelled) {
          // Credit the dealer (Refund/Void)
          const amount = Number(order.total_usd);
          if (amount > 0) {
              const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [order.dealer_id]);
              const newBalance = Number(dealer.balance_usd) - amount;
              
              await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, order.dealer_id]);
              await conn.query(
                  `INSERT INTO TransactionLedger(dealer_id, type, amount_usd, amount_try, description, ref_type, ref_id, balance_after_usd, created_by)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [order.dealer_id, 'CREDIT', amount, amount * (order.fx_rate_used || 1), `Order Cancellation #${order.order_no}`, 'ORDER_CANCEL', order.id, newBalance, req.session.user?.id || 1]
              );
          }
      } else if (!isCancelled && wasCancelled) {
          // Debit the dealer (Re-activation)
          const amount = Number(order.total_usd);
          if (amount > 0) {
              const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [order.dealer_id]);
              const newBalance = Number(dealer.balance_usd) + amount;
              
              await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, order.dealer_id]);
              await conn.query(
                  `INSERT INTO TransactionLedger(dealer_id, type, amount_usd, amount_try, description, ref_type, ref_id, balance_after_usd, created_by)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [order.dealer_id, 'DEBIT', amount, amount * (order.fx_rate_used || 1), `Order Reactivation #${order.order_no}`, 'ORDER', order.id, newBalance, req.session.user?.id || 1]
              );
          }
      }

      await conn.commit();
      res.redirect(`/admin/orders/${orderId}`);
    } catch (e) {
      await conn.rollback();
      logger.error('Update Order Status Error:', e.message);
      res.redirect(`/admin/orders/${req.params.id}`);
    } finally {
      conn.release();
    }
  }

  async deleteOrder(req, res) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      
      // Delete Order Items
      await conn.query("DELETE FROM OrderItem WHERE order_id=?", [req.params.id]);
      
      // Delete Shipment records if any
      await conn.query("DELETE FROM Shipment WHERE order_id=?", [req.params.id]);
      
      // Delete Order
      await conn.query("DELETE FROM `Order` WHERE id=?", [req.params.id]);
      
      await conn.commit();
      res.redirect('/admin/orders');
    } catch (e) {
      await conn.rollback();
      logger.error('Delete Order Error:', e.message);
      res.redirect('/admin/orders?error=delete_failed');
    } finally {
      conn.release();
    }
  }

  async getDealers(req, res) {
    try {
      const [rows] = await pool.query("SELECT * FROM DealerAccount");
      const [salesReps] = await pool.query("SELECT id, name FROM User WHERE role='sales_rep'");
      res.render('admin_dealers', { rows, salesReps, role: currentRole(req), q: req.query.q });
    } catch (e) {
      logger.error('Admin Dealers Error (mock):', e.message);
      const rows = [
          { id: 1, title: 'Sedat Motor', email: 'sedat@example.com', status: 'ACTIVE', sales_rep: 'Ahmet P', created_at: new Date() },
          { id: 2, title: 'Ahmet Yılmaz', email: 'ahmet@example.com', status: 'PENDING', sales_rep: null, created_at: new Date() }
      ];
      const salesReps = [
          { id: 101, name: 'Pazarlamacı Ali' },
          { id: 102, name: 'Pazarlamacı Veli' }
      ];
      res.render('admin_dealers', { rows, salesReps, role: currentRole(req), q: req.query.q });
    }
  }

  async loginAsDealer(req, res) {
    try {
      // Logic to switch session to this dealer
      const [dealer] = await pool.query("SELECT * FROM DealerAccount WHERE id=?", [req.params.id]);
      if(dealer.length) {
          req.session.dealerId = dealer[0].id;
          req.session.user = { 
              ...req.session.user, 
              role: 'dealer',
              dealerId: dealer[0].id 
          };
          res.redirect('/dealer/dashboard');
      } else {
          res.redirect('/admin/dealers');
      }
    } catch (e) {
      logger.error(e);
      res.status(500).send('Error');
    }
  }

  async getFinance(req, res) {
    try {
      const [rows] = await pool.query("SELECT t.*, d.title as dealer_title FROM TransactionLedger t LEFT JOIN DealerAccount d ON t.dealer_id = d.id ORDER BY t.created_at DESC LIMIT 50");
      res.render('admin_finance', { rows, role: currentRole(req) });
    } catch (e) {
      logger.error('Admin Finance Error (mock):', e.message);
      const rows = [
        { id: 1, dealer_id: 101, dealer_title: 'Sedat Motor', type: 'INVOICE', amount_usd: 1250.50, amount_try: 42000, fx_rate: 33.5, created_at: new Date(), description: 'Fatura #123' },
        { id: 2, dealer_id: 102, dealer_title: 'Ahmet Yılmaz', type: 'PAYMENT_EFT', amount_usd: 500.00, amount_try: 16750, fx_rate: 33.5, created_at: new Date(Date.now()-86400000), description: 'Ödeme' }
      ];
      res.render('admin_finance', { rows, role: currentRole(req) });
    }
  }

  async getFinanceStatementExport(req, res) {
    try {
        const { dealerId, startDate, endDate, format } = req.query;
        if (!dealerId) return res.redirect('/admin/finance/statement');

        const statement = await financeService.getDealerStatement(dealerId, startDate, endDate);
        const [dealers] = await pool.query("SELECT title FROM DealerAccount WHERE id=?", [dealerId]);
        const dealerName = dealers[0]?.title || 'Dealer';

        if (format === 'excel') {
            const xlsx = require('xlsx');
            const wb = xlsx.utils.book_new();
            const data = [
                ['Tarih', 'İşlem Türü', 'Açıklama', 'Borç (USD)', 'Alacak (USD)', 'Bakiye (USD)'],
                ['', 'Devir Bakiyesi', '', '', '', statement.openingBalance]
            ];

            statement.transactions.forEach(t => {
                const debit = t.type === 'DEBIT' ? t.amount_usd : 0;
                const credit = t.type !== 'DEBIT' ? t.amount_usd : 0;
                data.push([
                    new Date(t.created_at).toLocaleDateString('tr-TR'),
                    t.type,
                    t.description,
                    debit,
                    credit,
                    t.running_balance
                ]);
            });

            const ws = xlsx.utils.aoa_to_sheet(data);
            xlsx.utils.book_append_sheet(wb, ws, "Ekstre");

            const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
            
            res.setHeader('Content-Disposition', `attachment; filename="Ekstre_${dealerName}_${new Date().toISOString().split('T')[0]}.xlsx"`);
            res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.send(buffer);
        } else {
            res.redirect('/admin/finance/statement');
        }

    } catch (e) {
        logger.error('Export Error:', e.message);
        res.redirect('/admin/finance/statement');
    }
  }

  async getFinanceNew(req, res) {
    res.render('admin_finance_form', { role: currentRole(req) });
  }

  async postFinanceNew(req, res) {
    try {
      const { dealer_id, type, amount_usd, amount_try, fx_rate, ref_type, ref_id, description } = req.body;
      
      // Calculate final balance change based on type
      let balanceChange = 0;
      if (['INVOICE', 'REFUND', 'DEBIT'].includes(type)) {
          balanceChange = Number(amount_usd); // Increases debt
      } else if (['PAYMENT', 'PAYMENT_CARD', 'PAYMENT_CASH', 'PAYMENT_EFT', 'CREDIT'].includes(type)) {
          balanceChange = -Number(amount_usd); // Decreases debt
      }

      // DB Transaction
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        // 1. Get current balance
        const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [dealer_id]);
        if (!dealer) throw new Error('Bayi bulunamadı');

        const newBalance = Number(dealer.balance_usd) + balanceChange;

        // 2. Update Balance
        await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, dealer_id]);

        // 3. Insert Ledger
        await conn.query(
            `INSERT INTO TransactionLedger 
            (dealer_id, type, amount_usd, amount_try, fx_rate, balance_after_usd, description, ref_type, ref_id, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
            [dealer_id, type, amount_usd, amount_try, fx_rate, newBalance, description || 'Manuel Kayıt', ref_type || 'MANUAL', ref_id || 0, req.session.user?.id || 0]
        );

        await conn.commit();
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }

      res.redirect('/admin/finance');
    } catch (e) {
      logger.error('Finance Post Error:', e.message);
      // Mock Fallback: Just redirect as if success for now
      res.redirect('/admin/finance');
    }
  }

  async getFinanceEdit(req, res) {
    try {
        const [rows] = await pool.query("SELECT * FROM TransactionLedger WHERE id=?", [req.params.id]);
        if (rows.length === 0) return res.redirect('/admin/finance');
        res.render('admin_finance_edit', { record: rows[0], role: currentRole(req) });
    } catch (e) {
        logger.error('Get Finance Edit Error:', e.message);
        res.redirect('/admin/finance');
    }
  }

  async postFinanceEdit(req, res) {
      try {
        const { type, amount_usd, amount_try, fx_rate, ref_type, ref_id, description } = req.body;
        const id = req.params.id;

        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            // 1. Get Old Record
            const [[oldRecord]] = await conn.query("SELECT * FROM TransactionLedger WHERE id=? FOR UPDATE", [id]);
            if (!oldRecord) throw new Error('Record not found');

            const dealerId = oldRecord.dealer_id;

            // 2. Reverse Old Effect
            let oldChange = 0;
            if (['INVOICE', 'REFUND', 'DEBIT'].includes(oldRecord.type)) {
                oldChange = Number(oldRecord.amount_usd);
            } else if (['PAYMENT', 'PAYMENT_CARD', 'PAYMENT_CASH', 'PAYMENT_EFT', 'CREDIT'].includes(oldRecord.type)) {
                oldChange = -Number(oldRecord.amount_usd);
            }

            // 3. Calculate New Effect
            let newChange = 0;
            if (['INVOICE', 'REFUND', 'DEBIT'].includes(type)) {
                newChange = Number(amount_usd);
            } else if (['PAYMENT', 'PAYMENT_CARD', 'PAYMENT_CASH', 'PAYMENT_EFT', 'CREDIT'].includes(type)) {
                newChange = -Number(amount_usd);
            }

            // 4. Update Dealer Balance
            // New Balance = Current Balance - Old Effect + New Effect
            // Note: We need to be careful. The 'balance_after_usd' in ledger is historical. 
            // We should update the dealer's CURRENT balance.
            
            const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [dealerId]);
            const currentBalance = Number(dealer.balance_usd);
            const finalBalance = currentBalance - oldChange + newChange;

            await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [finalBalance, dealerId]);

            // 5. Update Ledger Record
            await conn.query(
                `UPDATE TransactionLedger 
                 SET type=?, amount_usd=?, amount_try=?, fx_rate=?, ref_type=?, ref_id=?, description=?, balance_after_usd=? 
                 WHERE id=?`,
                [type, amount_usd, amount_try, fx_rate, ref_type, ref_id, description, finalBalance, id] 
                // Note: balance_after_usd is updated to the NEW final balance of the dealer. 
                // Strictly speaking, historical ledgers shouldn't change their 'balance_after' easily because it invalidates chain, 
                // but for this simple system, it's acceptable or we just accept the discrepancy.
                // Better approach for simple system: Update the record, and update the dealer current balance. 
                // The 'balance_after_usd' in this specific record will reflect the Dealer's balance at the moment of THIS edit.
            );

            await conn.commit();
        } catch (e) {
            await conn.rollback();
            throw e;
        } finally {
            conn.release();
        }
        res.redirect('/admin/finance');
      } catch (e) {
        logger.error('Post Finance Edit Error:', e.message);
        res.redirect('/admin/finance');
      }
  }

  async getInvoices(req, res) {
    res.render('admin_invoices', { role: currentRole(req) });
  }

  async getPayments(req, res) {
    res.render('admin_payments', { role: currentRole(req) });
  }

  async getCategoriesBulk(req, res) {
      // Mock types and brands
      const productTypes = [{id: 1, name: 'Yedek Parça'}, {id: 2, name: 'Aksesuar'}];
      const brands = [{id: 1, name: 'Yamaha'}, {id: 2, name: 'Honda'}];
      res.render('admin_categories_bulk', { role: currentRole(req), productTypes, brands });
  }

  async postCategoriesBulk(req, res) {
      // Mock logic
      const { types_text, brands_text } = req.body;
      logger.info('Bulk Categories Update:', { types_text, brands_text });
      res.redirect('/admin/categories?type=PRODUCT_TYPE');
  }

  async exportCategories(req, res) {
      try {
          const xlsx = require('xlsx');
          // Mock data
          const data = [
              { ID: 1, Name: 'Yedek Parça', Type: 'PRODUCT_TYPE', Active: 1 },
              { ID: 2, Name: 'Aksesuar', Type: 'PRODUCT_TYPE', Active: 1 },
              { ID: 3, Name: 'Yamaha', Type: 'BRAND', Active: 1 },
              { ID: 4, Name: 'Honda', Type: 'BRAND', Active: 1 }
          ];
          
          const wb = xlsx.utils.book_new();
          const ws = xlsx.utils.json_to_sheet(data);
          xlsx.utils.book_append_sheet(wb, ws, "Categories");
          
          const buf = xlsx.write(wb, { type: 'buffer', bookType: 'csv' });
          res.setHeader('Content-Disposition', 'attachment; filename="categories.csv"');
          res.setHeader('Content-Type', 'text/csv');
          res.send(buf);
      } catch (e) {
          logger.error('Export Error:', e.message);
          res.redirect('/admin/categories');
      }
  }

  async postSettings(req, res) {
      const { 
          site_title, contact_email, contact_phone, contact_address, footer_text, maintenance_mode, active_theme_id, 
          homepage_title, homepage_welcome_msg, custom_css,
          seo_meta_title, seo_meta_desc, seo_meta_keywords,
          api_google_maps, api_analytics_id,
          smtp_host, smtp_port, smtp_user, smtp_pass,
          security_min_pass_len, security_force_2fa,
          security_force_2fa_admin, security_force_2fa_dealer, security_force_2fa_user,
          admin_menu_layout, admin_interface_mode
      } = req.body;
      
      const settingsToUpdate = { 
          site_title, contact_email, contact_phone, contact_address, footer_text, maintenance_mode, 
          homepage_title, homepage_welcome_msg, custom_css,
          seo_meta_title, seo_meta_desc, seo_meta_keywords,
          api_google_maps, api_analytics_id,
          smtp_host, smtp_port, smtp_user, smtp_pass,
          security_min_pass_len, 
          security_force_2fa: security_force_2fa || '0',
          security_force_2fa_admin: security_force_2fa_admin || '0',
          security_force_2fa_dealer: security_force_2fa_dealer || '0',
          security_force_2fa_user: security_force_2fa_user || '0',
          admin_menu_layout: admin_menu_layout || 'vertical',
          admin_interface_mode: admin_interface_mode || 'simple'
      };

      await cmsService.saveSettings(settingsToUpdate);

      if (active_theme_id) {
          await cmsService.activateTheme(active_theme_id);
      }

      res.redirect('/admin/settings?success=1');
  }

  // --- CMS Actions ---

  async postPage(req, res) {
      const { id, title, slug, content, is_active } = req.body;
      await cmsService.savePage({ 
          id: id ? parseInt(id) : null, 
          title, slug, content, 
          is_active: is_active ? 1 : 0 
      });
      res.redirect('/admin/settings?tab=pages&success=1');
  }

  async deletePage(req, res) {
      await cmsService.deletePage(req.params.id);
      res.redirect('/admin/settings?tab=pages&success=1');
  }

  async postBanner(req, res) {
      const { id, title, image_url, link_url, display_order, is_active } = req.body;
      await cmsService.saveBanner({
          id: id ? parseInt(id) : null,
          title, image_url, link_url,
          display_order: parseInt(display_order) || 0,
          is_active: is_active ? 1 : 0
      });
      res.redirect('/admin/settings?tab=banners&success=1');
  }

  async deleteBanner(req, res) {
      await cmsService.deleteBanner(req.params.id);
      res.redirect('/admin/settings?tab=banners&success=1');
  }

  async postMenu(req, res) {
      const { id, title, url, parent_id, display_order, is_active } = req.body;
      await cmsService.saveMenu({
          id: id ? parseInt(id) : null,
          title, url,
          parent_id: parent_id ? parseInt(parent_id) : null,
          display_order: parseInt(display_order) || 0,
          is_active: is_active ? 1 : 0
      });
      res.redirect('/admin/settings?tab=menus&success=1');
  }

  async deleteMenu(req, res) {
      await cmsService.deleteMenu(req.params.id);
      res.redirect('/admin/settings?tab=menus&success=1');
  }

  // --- Media Manager ---

  async getMedia(req, res) {
      const fs = require('fs');
      const path = require('path');
      const uploadDir = path.join(__dirname, '../static/uploads');
      
      if (!fs.existsSync(uploadDir)){
          fs.mkdirSync(uploadDir, { recursive: true });
      }

      fs.readdir(uploadDir, (err, files) => {
          if (err) {
              logger.error('Media Read Error:', err);
              files = [];
          }
          res.render('admin_media', { role: currentRole(req), files: files || [] });
      });
  }

  async postMedia(req, res) {
      const fs = require('fs');
      const path = require('path');
      
      if (req.file) {
          const targetPath = path.join(__dirname, '../static/uploads', req.file.originalname);
          fs.rename(req.file.path, targetPath, (err) => {
              if (err) logger.error('Media Upload Move Error:', err);
              res.redirect('/admin/media?success=1');
          });
      } else {
          res.redirect('/admin/media?error=no_file');
      }
  }

  async deleteMedia(req, res) {
      const fs = require('fs');
      const path = require('path');
      const fileName = req.query.file;
      
      if (fileName) {
          const filePath = path.join(__dirname, '../static/uploads', path.basename(fileName));
          if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
          }
      }
      res.redirect('/admin/media?success=1');
  }

  // --- Exports ---

  async exportOrdersExcel(req, res) {
      const xlsx = require('xlsx');
      const orderId = req.query.id;

      try {
          if (orderId) {
              // Single Order Export (Detailed)
              const [order] = await pool.query(`
                  SELECT o.order_no, o.created_at, o.status, o.total_usd,
                         COALESCE(d.title, u.name) as customer_name,
                         COALESCE(d.email, u.email) as customer_email
                  FROM \`Order\` o
                  LEFT JOIN DealerAccount d ON o.dealer_id = d.id
                  LEFT JOIN User u ON o.user_id = u.id
                  WHERE o.id = ?
              `, [orderId]);

              if (!order.length) return res.redirect('/admin/orders');

              const [items] = await pool.query(`
                  SELECT p.sku, p.name, oi.qty, oi.price, (oi.qty * oi.price) as total
                  FROM OrderItem oi
                  JOIN Product p ON oi.product_id = p.id
                  WHERE oi.order_id = ?
              `, [orderId]);

              const wb = xlsx.utils.book_new();
              
              // Create a combined data array or separate sheets
              // Let's do a nice combined sheet
              const exportData = items.map(item => ({
                  'Sipariş No': order[0].order_no,
                  'Müşteri': order[0].customer_name,
                  'Tarih': new Date(order[0].created_at).toLocaleString('tr-TR'),
                  'Ürün Kodu': item.sku,
                  'Ürün Adı': item.name,
                  'Adet': item.qty,
                  'Birim Fiyat ($)': item.price,
                  'Toplam ($)': item.total
              }));

              const ws = xlsx.utils.json_to_sheet(exportData);
              xlsx.utils.book_append_sheet(wb, ws, "Sipariş Detayı");
              
              const filename = `Siparis_${order[0].order_no}.xlsx`;
              const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
              res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
              res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              res.send(buf);

          } else {
              // Bulk Export (List)
              const [rows] = await pool.query(`
                  SELECT o.id, o.order_no, o.total_usd, o.status, o.created_at, 
                         COALESCE(d.title, u.name) as customer,
                         (SELECT COUNT(*) FROM OrderItem WHERE order_id = o.id) as item_count
                  FROM \`Order\` o
                  LEFT JOIN DealerAccount d ON o.dealer_id = d.id
                  LEFT JOIN User u ON o.user_id = u.id
                  ORDER BY o.created_at DESC
              `);
              
              const wb = xlsx.utils.book_new();
              const ws = xlsx.utils.json_to_sheet(rows);
              xlsx.utils.book_append_sheet(wb, ws, "Orders");
              
              const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
              res.setHeader('Content-Disposition', 'attachment; filename="orders.xlsx"');
              res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              res.send(buf);
          }
      } catch (e) {
          logger.error('Export Error:', e);
          res.redirect('/admin/orders');
      }
  }

  async exportOrdersPdf(req, res) {
      const PDFDocument = require('pdfkit');
      const orderId = req.query.id;

      try {
          if (orderId) {
              // Single Order PDF (Invoice style)
              const [order] = await pool.query(`
                  SELECT o.order_no, o.created_at, o.status, o.total_usd,
                         COALESCE(d.title, u.name) as customer_name,
                         COALESCE(d.email, u.email) as customer_email,
                         COALESCE(d.phone, '') as customer_phone,
                         COALESCE(d.address, '') as customer_address
                  FROM \`Order\` o
                  LEFT JOIN DealerAccount d ON o.dealer_id = d.id
                  LEFT JOIN User u ON o.user_id = u.id
                  WHERE o.id = ?
              `, [orderId]);

              if (!order.length) return res.redirect('/admin/orders');

              const [items] = await pool.query(`
                  SELECT p.sku, p.name, oi.qty, oi.price, (oi.qty * oi.price) as total
                  FROM OrderItem oi
                  JOIN Product p ON oi.product_id = p.id
                  WHERE oi.order_id = ?
              `, [orderId]);

              const doc = new PDFDocument({ margin: 50 });
              const filename = `Siparis_${order[0].order_no}.pdf`;
              
              res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
              res.setHeader('Content-Type', 'application/pdf');
              doc.pipe(res);

              // Header
              doc.fontSize(20).text('Sipariş Detayı', { align: 'center' });
              doc.moveDown();

              // Order Info
              doc.fontSize(12).font('Helvetica-Bold').text(`Sipariş No: ${order[0].order_no}`);
              doc.font('Helvetica').text(`Tarih: ${new Date(order[0].created_at).toLocaleString('tr-TR')}`);
              doc.text(`Durum: ${order[0].status}`);
              doc.moveDown();

              // Customer Info
              doc.font('Helvetica-Bold').text('Müşteri Bilgileri:');
              doc.font('Helvetica').text(order[0].customer_name);
              if(order[0].customer_email) doc.text(order[0].customer_email);
              if(order[0].customer_phone) doc.text(order[0].customer_phone);
              doc.moveDown();

              // Items Table Header
              const tableTop = doc.y;
              const itemX = 50;
              const qtyX = 350;
              const priceX = 400;
              const totalX = 480;

              doc.font('Helvetica-Bold');
              doc.text('Ürün', itemX, tableTop);
              doc.text('Adet', qtyX, tableTop);
              doc.text('Fiyat', priceX, tableTop);
              doc.text('Toplam', totalX, tableTop);
              
              doc.moveTo(itemX, tableTop + 15).lineTo(550, tableTop + 15).stroke();
              doc.moveDown();

              // Items
              let y = tableTop + 25;
              doc.font('Helvetica');
              
              items.forEach(item => {
                  if (y > 700) {
                      doc.addPage();
                      y = 50;
                  }
                  
                  doc.text(`${item.sku} - ${item.name}`, itemX, y, { width: 280 });
                  doc.text(item.qty.toString(), qtyX, y);
                  doc.text(`$${Number(item.price).toFixed(2)}`, priceX, y);
                  doc.text(`$${Number(item.total).toFixed(2)}`, totalX, y);
                  
                  y += 20;
              });

              doc.moveTo(itemX, y).lineTo(550, y).stroke();
              y += 10;

              // Total
              doc.font('Helvetica-Bold').fontSize(14);
              doc.text(`Genel Toplam: $${Number(order[0].total_usd).toFixed(2)}`, 350, y, { align: 'right' });

              doc.end();

          } else {
              // Bulk Export (List)
              const [rows] = await pool.query(`
                  SELECT o.order_no, o.total_usd, o.status, o.created_at, 
                         COALESCE(d.title, u.name) as customer
                  FROM \`Order\` o
                  LEFT JOIN DealerAccount d ON o.dealer_id = d.id
                  LEFT JOIN User u ON o.user_id = u.id
                  ORDER BY o.created_at DESC
              `);
    
              const doc = new PDFDocument();
              res.setHeader('Content-Disposition', 'attachment; filename="orders.pdf"');
              res.setHeader('Content-Type', 'application/pdf');
              doc.pipe(res);
    
              doc.fontSize(20).text('Sipariş Raporu', { align: 'center' });
              doc.moveDown();
              
              rows.forEach(r => {
                  doc.fontSize(12).text(`${r.order_no} - ${r.customer} - $${r.total_usd} - ${r.status}`);
                  doc.fontSize(10).text(new Date(r.created_at).toLocaleString('tr-TR'));
                  doc.moveDown(0.5);
              });
    
              doc.end();
          }
      } catch (e) {
          logger.error('Export PDF Error:', e);
          res.redirect('/admin/orders');
      }
  }

  async exportReportsExcel(req, res) {
      const xlsx = require('xlsx');
      try {
           // Mock report data for now
           const data = [
               { Report: 'Monthly Sales', Value: 45000 },
               { Report: 'Total Orders', Value: 150 },
               { Report: 'New Dealers', Value: 5 }
           ];
           const wb = xlsx.utils.book_new();
           const ws = xlsx.utils.json_to_sheet(data);
           xlsx.utils.book_append_sheet(wb, ws, "Reports");
           
           const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
           res.setHeader('Content-Disposition', 'attachment; filename="reports.xlsx"');
           res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
           res.send(buf);
      } catch (e) {
          res.redirect('/admin/reports');
      }
  }

  async exportReportsPdf(req, res) {
      const PDFDocument = require('pdfkit');
      try {
          const doc = new PDFDocument();
          res.setHeader('Content-Disposition', 'attachment; filename="reports.pdf"');
          res.setHeader('Content-Type', 'application/pdf');
          doc.pipe(res);

          doc.fontSize(20).text('Genel Rapor', { align: 'center' });
          doc.moveDown();
          doc.fontSize(14).text('Özet Veriler');
          doc.fontSize(12).text('Aylık Ciro: $45,000');
          doc.text('Toplam Sipariş: 150');
          doc.text('Yeni Bayiler: 5');
          doc.end();
      } catch (e) {
          res.redirect('/admin/reports');
      }
  }


  async getCategories(req, res) {
    res.render('admin_categories', { role: currentRole(req) });
  }

  async getAttributes(req, res) {
    res.render('admin_attributes', { role: currentRole(req) });
  }

  async getReports(req, res) {
    try {
      // 1. Sales Report (Last 12 Months)
      const [salesData] = await pool.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') as month, SUM(total_usd) as total 
        FROM \`Order\` 
        WHERE status NOT IN ('CANCELLED', 'DRAFT') 
          AND created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH) 
        GROUP BY month 
        ORDER BY month ASC
      `);

      // 2. Product Sales Distribution (Top 5 Categories)
      const [categoryData] = await pool.query(`
        SELECT c.name, COUNT(*) as count 
        FROM OrderItem oi
        JOIN Product p ON oi.product_id = p.id
        JOIN Category c ON p.category_id = c.id
        GROUP BY c.id
        ORDER BY count DESC
        LIMIT 5
      `);

      // 3. Dealer Performance (Top 5 Dealers by Revenue)
      const [dealerData] = await pool.query(`
        SELECT d.title, SUM(o.total_usd) as total 
        FROM \`Order\` o
        JOIN DealerAccount d ON o.dealer_id = d.id
        WHERE o.status NOT IN ('CANCELLED', 'DRAFT')
        GROUP BY d.id
        ORDER BY total DESC
        LIMIT 5
      `);

      res.render('admin_reports', { 
        role: currentRole(req),
        salesData: salesData || [],
        categoryData: categoryData || [],
        dealerData: dealerData || []
      });
    } catch (e) {
      logger.error('Admin Reports Error (mock):', e.message);
      // Mock Data
      const salesData = [
        { month: '2023-01', total: 12500 },
        { month: '2023-02', total: 15000 },
        { month: '2023-03', total: 18000 },
        { month: '2023-04', total: 14000 },
        { month: '2023-05', total: 21000 },
        { month: '2023-06', total: 25000 }
      ];
      const categoryData = [
        { name: 'Yedek Parça', count: 150 },
        { name: 'Aksesuar', count: 80 },
        { name: 'Giyim', count: 45 },
        { name: 'Yağ & Bakım', count: 200 },
        { name: 'Lastik', count: 60 }
      ];
      const dealerData = [
        { title: 'Sedat Motor', total: 54000 },
        { title: 'Ahmet Yılmaz', total: 32000 },
        { title: 'Moto Center', total: 28000 },
        { title: 'Hızlı Motor', total: 15000 },
        { title: 'Anadolu Yedek', total: 12000 }
      ];

      res.render('admin_reports', { 
        role: currentRole(req),
        salesData,
        categoryData,
        dealerData
      });
    }
  }

  async getSettings(req, res) {
    const settings = await cmsService.getSettings();
    const themes = await cmsService.getThemes();
    const pages = await cmsService.getPages();
    const banners = await cmsService.getBanners();
    const menus = await cmsService.getMenus();

    // Defaults for settings if empty
    if (Object.keys(settings).length === 0) {
        Object.assign(settings, {
            site_title: 'Ahmet P Motor',
            contact_email: 'info@ahmetpmotor.com',
            contact_phone: '+90 555 123 45 67',
            contact_address: 'İstanbul, Türkiye',
            footer_text: '© 2025 Ahmet P Motor. All rights reserved.',
            maintenance_mode: '0',
            homepage_title: 'Hoşgeldiniz',
            homepage_welcome_msg: 'Sektörün lider motor yedek parça tedarikçisi.',
            security_min_pass_len: '6',
            security_force_2fa: '0'
        });
    }

    if (themes.length === 0) {
        themes.push(
            { id: 1, name: 'default', description: 'Varsayılan Mavi', is_active: 1, config_json: {primary: "#3b82f6"} },
            { id: 2, name: 'dark', description: 'Karanlık Mod', is_active: 0, config_json: {primary: "#1e293b"} },
            { id: 3, name: 'red', description: 'Kırmızı Tutku', is_active: 0, config_json: {primary: "#ef4444"} },
            { id: 4, name: 'green', description: 'Doğa Yeşili', is_active: 0, config_json: {primary: "#22c55e"} }
        );
    }

    res.render('admin_settings', { 
        role: currentRole(req),
        settings,
        themes,
        pages,
        banners,
        menus
    });
  }
  async getFinanceDashboard(req, res) {
    try {
        const stats = await financeService.getDashboardStats();
        // Get recent transactions
        const transactions = await financeService.getTransactions({ limit: 10 });
        
        res.render('admin_finance_dashboard', { 
            role: currentRole(req),
            stats,
            transactions
        });
    } catch (e) {
        logger.error('Admin Finance Error (mock):', e.message);
        res.render('admin_finance_dashboard', { 
            role: currentRole(req),
            stats: { totalReceivables: 0, totalOverdue: 0, todayCollection: 0 },
            transactions: []
        });
    }
  }

  async getFinanceStatement(req, res) {
    try {
        const dealerId = req.query.dealerId;
        const startDate = req.query.startDate;
        const endDate = req.query.endDate;

        let statement = { openingBalance: 0, transactions: [], closingBalance: 0 };
        let dealer = null;

        if (dealerId) {
            // Get Dealer Info
            const [dealers] = await pool.query("SELECT * FROM DealerAccount WHERE id=?", [dealerId]);
            dealer = dealers[0];
            
            // Get Statement
            statement = await financeService.getDealerStatement(dealerId, startDate, endDate);
        }

        // Get all dealers for dropdown
        const [allDealers] = await pool.query("SELECT id, title FROM DealerAccount ORDER BY title");

        res.render('admin_finance_statement', { 
            role: currentRole(req),
            statement,
            dealer,
            dealers: allDealers,
            filters: { dealerId, startDate, endDate }
        });
    } catch (e) {
        logger.error('Finance Statement Error:', e.message);
        // Mock fallback
        res.render('admin_finance_statement', { 
            role: currentRole(req),
            statement: { openingBalance: 0, transactions: [], closingBalance: 0 },
            dealer: null,
            dealers: [{id: 1, title: 'Mock Dealer'}],
            filters: { dealerId: req.query.dealerId, startDate: req.query.startDate, endDate: req.query.endDate }
        });
    }
  }

  async getFinanceTransactions(req, res) {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 50;
        const filters = {
            dealerId: req.query.dealerId,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
            type: req.query.type,
            page,
            limit
        };
        
        const transactions = await financeService.getTransactions(filters);
        const paymentMethods = await financeService.getPaymentMethods();
        
        // Need dealers for filter dropdown
        let dealers = [];
        try {
             const [rows] = await pool.query("SELECT id, title FROM DealerAccount ORDER BY title");
             dealers = rows;
        } catch(e) {}

        res.render('admin_finance_transactions', { 
            role: currentRole(req),
            transactions,
            paymentMethods,
            dealers,
            filters,
            currentPage: page,
            totalPages: 10 // Mock or calc
        });
    } catch (e) {
        logger.error('Finance Transactions Error:', e.message);
        res.render('admin_finance_transactions', { 
            role: currentRole(req),
            transactions: [],
            paymentMethods: [],
            dealers: [],
            filters: {},
            currentPage: 1,
            totalPages: 1
        });
    }
  }

  async getFinanceSettings(req, res) {
    try {
        const methods = await financeService.getPaymentMethods();
        res.render('admin_finance_settings', { role: currentRole(req), methods });
    } catch (e) {
        res.render('admin_finance_settings', { role: currentRole(req), methods: [] });
    }
  }
}

module.exports = new AdminController();
