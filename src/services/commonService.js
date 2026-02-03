const { pool } = require('../db');
const logger = require('../logger');
const cache = require('../utils/cache');

class CommonService {
  async getExchangeRate(pair = 'USDTRY') {
    const cacheKey = `rate:${pair}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    try {
      const [rows] = await pool.query('SELECT rate FROM ExchangeRate WHERE pair=? ORDER BY fetched_at DESC LIMIT 1', [pair]);
      const rate = rows.length ? rows[0].rate : null;
      if (rate) cache.set(cacheKey, rate); // Cache it
      return rate;
    } catch (e) {
      // Mock Rate
      return 34.50;
    }
  }

  async getCategories() {
    const cacheKey = 'all_categories';
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    try {
      const [rows] = await pool.query('SELECT id, name, parent_id, type, sort_order FROM Category WHERE is_active=1 ORDER BY sort_order, name');
      cache.set(cacheKey, rows);
      return rows;
    } catch (e) {
      // Mock Categories
      return [
          {id: 1, name: 'Lastik', parent_id: null, type: 'PRODUCT_TYPE', sort_order: 1},
          {id: 2, name: 'Akü', parent_id: null, type: 'PRODUCT_TYPE', sort_order: 2},
          {id: 3, name: 'Yağ', parent_id: null, type: 'PRODUCT_TYPE', sort_order: 3},
          {id: 10, name: 'Michelin', parent_id: null, type: 'BRAND', sort_order: 1},
          {id: 11, name: 'Varta', parent_id: null, type: 'BRAND', sort_order: 2}
      ];
    }
  }

  async getBankAccounts() {
    try {
      const [rows] = await pool.query('SELECT * FROM CompanyBankAccount WHERE is_active=1');
      return rows;
    } catch (e) {
      // Mock Bank Accounts
      return [
          {id: 1, bank_name: 'Mock Bank', branch_code: '123', account_no: '123456789', iban: 'TR12 3456 7890 1234 5678 90', currency: 'TL'},
          {id: 2, bank_name: 'Mock Bank USD', branch_code: '123', account_no: '987654321', iban: 'TR98 7654 3210 9876 5432 10', currency: 'USD'}
      ];
    }
  }
}

module.exports = new CommonService();
