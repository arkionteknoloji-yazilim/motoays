const { pool } = require('../db');
const logger = require('../logger');
const cartService = require('./cartService'); // Import cartService to access memory cart items

class OrderService {
  constructor() {
    this.memoryOrders = [];
    this.nextOrderId = 5000;
  }

  async createOrder(dealerId, userId, role, cartId, shipDetails, fxRate) {
    try {
        const [ci] = await pool.query(
          `SELECT product_id, qty, unit_price_usd_snapshot, discount_rate_snapshot,
                  (qty * unit_price_usd_snapshot * (1 - discount_rate_snapshot/100)) AS line_total_usd
           FROM CartItem WHERE cart_id=?`, [cartId]
        );
        
        if (!ci.length) throw new Error('Cart is empty');
    
        const subtotal = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot, 0);
        const discount = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot * (x.discount_rate_snapshot/100), 0);
        const total = subtotal - discount;
        const orderNo = 'ORD' + Date.now();
        
        const connection = await pool.getConnection();
        try {
          await connection.beginTransaction();
    
          const [ins] = await connection.query(
            `INSERT INTO \`Order\`(order_no, dealer_id, created_by, created_via_role, status, subtotal_usd, discount_usd, total_usd, fx_rate_used, notes)
             VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [orderNo, dealerId, userId, role, 'PENDING', subtotal, discount, total, fxRate, JSON.stringify(shipDetails)]
          );
          const orderId = ins.insertId;
    
          // Update Dealer Balance and Create Ledger Entry
          const [[account]] = await connection.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [dealerId]);
          const newBalance = Number(account.balance_usd) + total;
          
          await connection.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, dealerId]);
          
          await connection.query(
            `INSERT INTO TransactionLedger(dealer_id, type, amount_usd, amount_try, description, ref_type, ref_id, balance_after_usd, created_by)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [dealerId, 'DEBIT', total, total * fxRate, `Sipariş #${orderNo}`, 'ORDER', orderId, newBalance, userId]
          );
    
          for (const x of ci) {
            await connection.query(
              `INSERT INTO OrderItem(order_id, product_id, qty, unit_price_usd, discount_rate, line_total_usd)
               VALUES (?,?,?,?,?,?)`,
              [orderId, x.product_id, x.qty, x.unit_price_usd_snapshot, x.discount_rate_snapshot, x.line_total_usd]
            );
            
            await connection.query(
              `UPDATE Inventory SET qty_on_hand=GREATEST(0, qty_on_hand-?) WHERE product_id=? AND warehouse_id=(SELECT id FROM Warehouse ORDER BY id LIMIT 1)`,
              [x.qty, x.product_id]
            );
            
            await connection.query(
              `INSERT INTO StockMovement(product_id, qty_delta, reason, ref_type, ref_id, created_by)
               VALUES (?,?,?,?,?,?)`,
              [x.product_id, -x.qty, 'SALE', 'Order', orderId, userId]
            );
          }
    
          await connection.query('DELETE FROM CartItem WHERE cart_id=?', [cartId]);
          await connection.commit();
          
          return { orderId, orderNo, total };
        } catch (e) {
          await connection.rollback();
          throw e;
        } finally {
          connection.release();
        }
    } catch (e) {
        // Mock / Memory Fallback
        logger.error('Order Creation DB Error (falling back to memory):', e.message);

        const ci = await cartService.getCartItems(cartId);
        if (!ci || !ci.length) throw new Error('Sepet boş (Mock)');

        const subtotal = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot, 0);
        const discount = ci.reduce((s, x) => s + x.qty * x.unit_price_usd_snapshot * (x.discount_rate_snapshot/100), 0);
        const total = subtotal - discount;
        const orderNo = 'MOCK-ORD-' + Date.now();
        const orderId = this.nextOrderId++;

        const newOrder = {
            id: orderId,
            order_no: orderNo,
            dealer_id: dealerId,
            created_by: userId,
            status: 'PENDING',
            subtotal_usd: subtotal,
            discount_usd: discount,
            total_usd: total,
            created_at: new Date(),
            items: ci
        };
        
        this.memoryOrders.push(newOrder);
        
        // Clear cart in memory
        await cartService.clearCart(cartId);

        return { orderId, orderNo, total };
    }
  }

  // Helper to get orders (mock aware)
  async getDealerOrders(dealerId) {
      try {
          const [rows] = await pool.query('SELECT * FROM `Order` WHERE dealer_id=? ORDER BY id DESC', [dealerId]);
          return rows;
      } catch (e) {
          return this.memoryOrders.filter(o => o.dealer_id == dealerId).sort((a,b) => b.id - a.id);
      }
  }
}

module.exports = new OrderService();
