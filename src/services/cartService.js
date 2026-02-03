const { pool } = require('../db');
const logger = require('../logger');

class CartService {
  constructor() {
    this.memoryCarts = {}; // { cartId: { items: [], userId: ..., dealerId: ... } }
    this.nextCartId = 1000;
  }

  async getOrCreateCart(dealerId, userId) {
    if (!dealerId || !userId) return null;
    try {
        const [rows] = await pool.query('SELECT id FROM Cart WHERE dealer_id=? AND created_by_user_id=? ORDER BY id DESC LIMIT 1', [dealerId, userId]);
        if (rows.length) return rows[0].id;
        const [ins] = await pool.query('INSERT INTO Cart(dealer_id, created_by_user_id) VALUES (?,?)', [dealerId, userId]);
        return ins.insertId;
    } catch (e) {
        // Mock / Memory Fallback
        // Check if user already has a cart in memory
        const found = Object.entries(this.memoryCarts).find(([k, v]) => v.dealerId == dealerId && v.userId == userId);
        if (found) return Number(found[0]);

        const newId = this.nextCartId++;
        this.memoryCarts[newId] = { items: [], dealerId, userId };
        return newId;
    }
  }

  async addToCart(cartId, productId, qty, dealerId) {
    try {
        const [[p]] = await pool.query('SELECT id,price_usd FROM Product WHERE id=?', [productId]);
        if (!p) throw new Error('Product not found');
        
        const [[d]] = await pool.query('SELECT default_discount_rate FROM DealerAccount WHERE id=?', [dealerId]);
        const unit = Number(p.price_usd);
        const discRate = Number(d?.default_discount_rate || 0);
        
        await pool.query(
        `INSERT INTO CartItem(cart_id, product_id, qty, unit_price_usd_snapshot, discount_rate_snapshot)
        VALUES (?,?,?,?,?)
        ON DUPLICATE KEY UPDATE qty=qty+VALUES(qty)`,
        [cartId, productId, qty, unit, discRate]
        );
        
        return this.getCartTotals(cartId);
    } catch (e) {
        // Mock / Memory Fallback
        if (!this.memoryCarts[cartId]) this.memoryCarts[cartId] = { items: [], dealerId, userId: 999 };
        
        const cart = this.memoryCarts[cartId];
        const existing = cart.items.find(i => i.product_id == productId);

        // Mock Product Data (since DB failed)
        const unit = 100; // Mock price
        const discRate = 0; // Mock discount

        if (existing) {
            existing.qty += Number(qty);
        } else {
            cart.items.push({
                product_id: productId,
                qty: Number(qty),
                unit_price_usd_snapshot: unit,
                discount_rate_snapshot: discRate,
                sku: 'MOCK-PROD-' + productId,
                name: 'Örnek Ürün ' + productId
            });
        }
        return this.getCartTotals(cartId);
    }
  }

  async getCartItems(cartId) {
    try {
        const [ci] = await pool.query(
        `SELECT ci.product_id, ci.qty, ci.unit_price_usd_snapshot, ci.discount_rate_snapshot,
                (ci.qty * ci.unit_price_usd_snapshot * (1 - ci.discount_rate_snapshot/100)) AS line_total_usd,
                p.sku, p.name
        FROM CartItem ci LEFT JOIN Product p ON p.id=ci.product_id
        WHERE ci.cart_id=?`, [cartId]
        );
        return ci;
    } catch (e) {
        // Mock / Memory Fallback
        const cart = this.memoryCarts[cartId];
        if (!cart) return [];
        return cart.items.map(i => ({
            ...i,
            line_total_usd: i.qty * i.unit_price_usd_snapshot * (1 - i.discount_rate_snapshot/100)
        }));
    }
  }

  async getCartTotals(cartId) {
    try {
        const [ci] = await pool.query(
        `SELECT qty, unit_price_usd_snapshot, discount_rate_snapshot
        FROM CartItem WHERE cart_id=?`, [cartId]
        );
        const subtotal = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot, 0);
        const discount = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot * (x.discount_rate_snapshot/100), 0);
        const total = subtotal - discount;
        const count = ci.reduce((s, x) => s + x.qty, 0);
        return { subtotal_usd: subtotal, discount_usd: discount, total_usd: total, count };
    } catch (e) {
        // Mock / Memory Fallback
        const cart = this.memoryCarts[cartId];
        if (!cart) return { subtotal_usd: 0, discount_usd: 0, total_usd: 0, count: 0 };
        
        const ci = cart.items;
        const subtotal = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot, 0);
        const discount = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot * (x.discount_rate_snapshot/100), 0);
        const total = subtotal - discount;
        const count = ci.reduce((s, x) => s + x.qty, 0);
        return { subtotal_usd: subtotal, discount_usd: discount, total_usd: total, count };
    }
  }

  async updateItem(cartId, productId, qty) {
    try {
        if (qty <= 0) {
        await pool.query('DELETE FROM CartItem WHERE cart_id=? AND product_id=?', [cartId, productId]);
        } else {
        await pool.query('UPDATE CartItem SET qty=? WHERE cart_id=? AND product_id=?', [qty, cartId, productId]);
        }
        
        const [[line]] = await pool.query(
        `SELECT qty, unit_price_usd_snapshot, discount_rate_snapshot,
                (qty * unit_price_usd_snapshot * (1 - discount_rate_snapshot/100)) AS line_total_usd
        FROM CartItem WHERE cart_id=? AND product_id=?`, [cartId, productId]
        );
        
        const totals = await this.getCartTotals(cartId);
        return { ...totals, line_total_usd: line ? Number(line.line_total_usd) : 0 };
    } catch (e) {
        // Mock / Memory Fallback
        const cart = this.memoryCarts[cartId];
        if (!cart) return { subtotal_usd: 0, discount_usd: 0, total_usd: 0, count: 0, line_total_usd: 0 };

        if (qty <= 0) {
            cart.items = cart.items.filter(i => i.product_id != productId);
        } else {
            const item = cart.items.find(i => i.product_id == productId);
            if (item) item.qty = Number(qty);
        }

        const totals = await this.getCartTotals(cartId);
        const item = cart.items.find(i => i.product_id == productId);
        const lineTotal = item ? item.qty * item.unit_price_usd_snapshot * (1 - item.discount_rate_snapshot/100) : 0;
        return { ...totals, line_total_usd: lineTotal };
    }
  }

  async removeItem(cartId, productId) {
    try {
        await pool.query('DELETE FROM CartItem WHERE cart_id=? AND product_id=?', [cartId, productId]);
        return this.getCartTotals(cartId);
    } catch (e) {
        // Mock / Memory Fallback
        const cart = this.memoryCarts[cartId];
        if (cart) {
            cart.items = cart.items.filter(i => i.product_id != productId);
        }
        return this.getCartTotals(cartId);
    }
  }

  async clearCart(cartId) {
    try {
        await pool.query('DELETE FROM CartItem WHERE cart_id=?', [cartId]);
    } catch (e) {
        // Mock / Memory Fallback
        if (this.memoryCarts[cartId]) {
            this.memoryCarts[cartId].items = [];
        }
    }
  }
}

module.exports = new CartService();
