const { pool } = require('../db');
const logger = require('../logger');
const orderService = require('./orderService');

class DealerService {
  
  /**
   * Get dealer account details including balance and limits
   */
  async getDealerAccount(dealerId) {
    try {
      const [[account]] = await pool.query(
        `SELECT d.*, g.name as group_name, g.discount_rate as group_discount 
         FROM DealerAccount d 
         LEFT JOIN DealerGroup g ON g.id = d.group_id 
         WHERE d.id = ?`, 
        [dealerId]
      );
      if (!account) throw new Error('Account not found');
      return account;
    } catch (e) {
      // Mock Account
      return {
          id: dealerId,
          balance_usd: 1250.50,
          credit_limit_usd: 5000,
          group_name: 'Standart Bayi',
          group_discount: 10,
          dealer_code: 'BAYI-001',
          tax_office: 'Mock VD',
          tax_no: '1234567890'
      };
    }
  }

  /**
   * Add a financial transaction to the ledger
   * @param {number} dealerId 
   * @param {string} type 'DEBIT' (Debt increases) or 'CREDIT' (Debt decreases)
   * @param {number} amountUsd Positive number
   * @param {string} description 
   * @param {string} refType 'ORDER', 'PAYMENT', 'ADJUSTMENT'
   * @param {number} refId 
   */
  async addTransaction(dealerId, type, amountUsd, description, refType, refId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1. Get current balance
      const [[dealer]] = await conn.query('SELECT balance_usd FROM DealerAccount WHERE id=? FOR UPDATE', [dealerId]);
      if (!dealer) throw new Error('Dealer not found');

      let currentBalance = Number(dealer.balance_usd);
      let newBalance = currentBalance;
      const amount = Number(amountUsd);

      if (type === 'DEBIT') {
        newBalance += amount;
      } else if (type === 'CREDIT') {
        newBalance -= amount;
      } else {
        throw new Error('Invalid transaction type');
      }

      // 2. Update Dealer Balance
      await conn.query('UPDATE DealerAccount SET balance_usd=? WHERE id=?', [newBalance, dealerId]);

      // 3. Insert Ledger Entry
      await conn.query(
        `INSERT INTO TransactionLedger 
         (dealer_id, type, amount_usd, balance_after_usd, description, ref_type, ref_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [dealerId, type, amount, newBalance, description, refType, refId]
      );

      await conn.commit();
      return { success: true, newBalance };
    } catch (e) {
      await conn.rollback();
      logger.error(e);
      throw e;
    } finally {
      conn.release();
    }
  }

  /**
   * Check if dealer has enough credit limit
   */
  async checkCreditLimit(dealerId, amountToAdd) {
    const account = await this.getDealerAccount(dealerId);
    if (!account) return false;

    // credit_limit_usd is the max debt allowed.
    // balance_usd is the current debt.
    const currentDebt = Number(account.balance_usd);
    const limit = Number(account.credit_limit_usd);
    
    // If limit is 0, maybe it means unlimited? Or no credit? Let's assume strict 0 means no credit.
    // Or we can use a flag. For now, strict check.
    
    if (currentDebt + amountToAdd > limit) {
      return { allowed: false, currentDebt, limit, shortfall: (currentDebt + amountToAdd) - limit };
    }
    return { allowed: true };
  }

  async getLedger(dealerId, limit = 50) {
    try {
      const [rows] = await pool.query(
        `SELECT * FROM TransactionLedger WHERE dealer_id=? ORDER BY created_at DESC LIMIT ?`,
        [dealerId, limit]
      );
      return rows;
    } catch (e) {
      logger.error(e);
      throw e;
    }
  }

  async getDashboardStats(dealerId) {
    try {
      const [[pending]] = await pool.query(`SELECT COUNT(*) c FROM \`Order\` WHERE dealer_id=? AND status IN ('PENDING','APPROVED','PREPARING')`, [dealerId]);
      const [[shipment]] = await pool.query(`SELECT COUNT(*) c FROM \`Order\` WHERE dealer_id=? AND status='SHIPPED'`, [dealerId]);
      const [[turnover]] = await pool.query(`SELECT SUM(total_usd) t FROM \`Order\` WHERE dealer_id=? AND status NOT IN ('CANCELLED','DRAFT') AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MONTH)`, [dealerId]);
      const [recent] = await pool.query(`SELECT id, order_no, status, total_usd, created_at FROM \`Order\` WHERE dealer_id=? ORDER BY created_at DESC LIMIT 5`, [dealerId]);

      return {
        pendingCount: pending?.c || 0,
        shipmentCount: shipment?.c || 0,
        monthTurnoverUsd: turnover?.t || 0,
        recentOrders: recent
      };
    } catch (e) {
      // Mock Stats based on memory orders
      const orders = await orderService.getDealerOrders(dealerId);
      const pendingCount = orders.filter(o => ['PENDING','APPROVED','PREPARING'].includes(o.status)).length;
      const shipmentCount = orders.filter(o => o.status === 'SHIPPED').length;
      const monthTurnoverUsd = orders
          .filter(o => !['CANCELLED','DRAFT'].includes(o.status))
          .reduce((sum, o) => sum + (Number(o.total_usd)||0), 0);
      
      return { 
        pendingCount, 
        shipmentCount, 
        monthTurnoverUsd, 
        recentOrders: orders.slice(0, 5) 
      };
    }
  }

  async getSpendingChartData(dealerId) {
    try {
      // Last 6 months spending
      const [rows] = await pool.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') as month, SUM(total_usd) as total 
        FROM \`Order\` 
        WHERE dealer_id=? AND status NOT IN ('CANCELLED','DRAFT') AND created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
        GROUP BY month 
        ORDER BY month ASC
      `, [dealerId]);
      
      return rows;
    } catch (e) {
      logger.error('Chart Data Error:', e.message);
      return [];
    }
  }

  async getFinanceStats(dealerId, filters = {}) {
    try {
      let query = `SELECT * FROM TransactionLedger WHERE dealer_id=?`;
      const params = [dealerId];

      if (filters.from) { query += ' AND created_at >= ?'; params.push(filters.from); }
      if (filters.to) { query += ' AND created_at <= ?'; params.push(filters.to); }
      
      if (filters.type) {
         let dbType = filters.type;
         if (filters.type === 'INVOICE') dbType = 'ORDER';
         query += ' AND ref_type = ?'; 
         params.push(dbType);
      }

      query += ' ORDER BY created_at DESC LIMIT 50';
      
      const [rows] = await pool.query(query, params);
      
      let totalQuery = `SELECT SUM(amount_usd) as t_usd, SUM(amount_try) as t_try FROM TransactionLedger WHERE dealer_id=?`;
      const totalParams = [dealerId];
      if (filters.from) { totalQuery += ' AND created_at >= ?'; totalParams.push(filters.from); }
      if (filters.to) { totalQuery += ' AND created_at <= ?'; totalParams.push(filters.to); }
      if (filters.type) { 
         let dbType = filters.type;
         if (filters.type === 'INVOICE') dbType = 'ORDER';
         totalQuery += ' AND ref_type = ?'; 
         totalParams.push(dbType); 
      }

      const [[totals]] = await pool.query(totalQuery, totalParams);
      
      return { rows, total_usd: totals?.t_usd || 0, total_try: totals?.t_try || 0 };
    } catch (e) {
      logger.error(e);
      return { rows: [], total_usd: 0, total_try: 0 };
    }
  }

  async getOrders(dealerId, filters = {}) {
    try {
      let query = 'SELECT * FROM `Order` WHERE dealer_id=?';
      const params = [dealerId];

      if (filters.status) {
        query += ' AND status = ?';
        params.push(filters.status);
      }
      
      if (filters.from) {
        query += ' AND created_at >= ?';
        params.push(filters.from);
      }
      
      if (filters.to) {
        query += ' AND created_at <= ?';
        params.push(filters.to);
      }

      query += ' ORDER BY created_at DESC LIMIT 100';

      const [rows] = await pool.query(query, params);
      return rows;
    } catch (e) {
      // Mock / Memory Fallback
      let orders = await orderService.getDealerOrders(dealerId);
      
      if (filters.status) {
        orders = orders.filter(o => o.status === filters.status);
      }
      if (filters.from) {
        orders = orders.filter(o => new Date(o.created_at) >= new Date(filters.from));
      }
      if (filters.to) {
        orders = orders.filter(o => new Date(o.created_at) <= new Date(filters.to));
      }
      
      return orders;
    }
  }

  async getOrder(dealerId, orderId) {
    try {
      const [[order]] = await pool.query('SELECT * FROM `Order` WHERE id=? AND dealer_id=?', [orderId, dealerId]);
      if (!order) return null;

      const [items] = await pool.query(
        `SELECT oi.*, p.name as product_name, p.sku, p.slug 
         FROM OrderItem oi 
         JOIN Product p ON p.id = oi.product_id 
         WHERE oi.order_id=?`, 
        [orderId]
      );
      
      order.items = items;
      return order;
    } catch (e) {
      // Mock / Memory Fallback
      const orders = await orderService.getDealerOrders(dealerId);
      const order = orders.find(o => String(o.id) === String(orderId));
      
      if (order && !order.items) {
          order.items = []; // Should be populated during creation
      }
      // Ensure items have necessary display fields
      if (order && order.items) {
          order.items.forEach(item => {
              if(!item.product_name) item.product_name = item.name || 'Ürün ' + item.product_id;
              if(!item.sku) item.sku = 'MOCK-SKU';
          });
      }
      
      return order || null;
    }
  }

  async getAddresses(dealerId) {
    try {
      const [rows] = await pool.query('SELECT * FROM DealerAddress WHERE dealer_id=? ORDER BY is_default DESC, created_at DESC', [dealerId]);
      return rows;
    } catch (e) {
      logger.error(e);
      return [];
    }
  }

  async addAddress(dealerId, data) {
    try {
      if (data.is_default) {
        await pool.query('UPDATE DealerAddress SET is_default=0 WHERE dealer_id=?', [dealerId]);
      }
      await pool.query(
        'INSERT INTO DealerAddress (dealer_id, title, address, city, district, phone, is_default) VALUES (?,?,?,?,?,?,?)',
        [dealerId, data.title, data.address, data.city, data.district, data.phone, data.is_default ? 1 : 0]
      );
      return true;
    } catch (e) {
      logger.error(e);
      return false;
    }
  }

  async deleteAddress(dealerId, addressId) {
    try {
      await pool.query('DELETE FROM DealerAddress WHERE id=? AND dealer_id=?', [addressId, dealerId]);
      return true;
    } catch (e) {
      logger.error(e);
      return false;
    }
  }

  async getPayments(dealerId) {
    try {
      const [rows] = await pool.query('SELECT * FROM DealerPayment WHERE dealer_id=? ORDER BY created_at DESC', [dealerId]);
      return rows;
    } catch (e) {
      logger.error(e);
      return [];
    }
  }

  async addPayment(dealerId, data) {
    try {
      await pool.query(
        'INSERT INTO DealerPayment (dealer_id, amount_try, fx_rate, note, file_path) VALUES (?,?,?,?,?)',
        [dealerId, data.amount_try, data.fx_rate, data.note, data.file_path]
      );
      return true;
    } catch (e) {
      logger.error(e);
      return false;
    }
  }

  async getShipments(dealerId) {
    try {
      const [rows] = await pool.query(
        `SELECT s.*, o.order_no, o.total_usd 
         FROM Shipment s 
         JOIN \`Order\` o ON o.id = s.order_id 
         WHERE o.dealer_id=? 
         ORDER BY s.created_at DESC`, 
        [dealerId]
      );
      return rows;
    } catch (e) {
      logger.error(e);
      return [];
    }
  }
}

module.exports = new DealerService();
