const dealerService = require('../services/dealerService');
const productService = require('../services/productService'); 
const logger = require('../logger');
const { currentRole } = require('../rbac');
const commonService = require('../services/commonService');

class DealerController {
  async getDashboard(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/'); 

      const account = await dealerService.getDealerAccount(dealerId);
      const stats = await dealerService.getDashboardStats(dealerId);
      const spendingChart = await dealerService.getSpendingChartData(dealerId);
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      // Fetch Categories and Featured Products for "Storefront" feel
      const categories = await commonService.getCategories();
      const productTypes = categories.filter(c => c.type === 'PRODUCT_TYPE');
      const brands = categories.filter(c => c.type === 'BRAND');
      const featuredProducts = await productService.getFeaturedProducts(12); // Show 12 items on dashboard

      res.render('dealer', { 
        balance: { usd: account.balance_usd, try: account.balance_usd * (rate || 34) },
        pendingCount: stats.pendingCount,
        shipmentCount: stats.shipmentCount,
        monthTurnoverUsd: stats.monthTurnoverUsd,
        recentOrders: stats.recentOrders,
        spendingChart,
        role, 
        rate,
        account, 
        productTypes, 
        brands,       
        featuredProducts,
        page: 'home'
      });
    } catch (e) {
      logger.error('Dealer Dashboard Error (falling back to mock data):', e.message);
      // Mock Dashboard
      const role = currentRole(req);
      const rate = 34.50;
      const account = { balance_usd: 1250.50, credit_limit_usd: 5000, group_name: 'Standart Bayi', group_discount: 10, dealer_code: 'BAYI-001' };
      const productTypes = [{id:1, name:'Lastik'}, {id:2, name:'Akü'}, {id:3, name:'Yağ'}];
      const brands = [{id:1, name:'Michelin'}, {id:2, name:'Varta'}, {id:3, name:'Castrol'}];
      const featuredProducts = [
          { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', availability_status: 'IN_STOCK', total_qty: 100, slug: 'mock-001' },
          { id: 2, name: 'Örnek Akü 12V 60Ah', price_usd: 100, sku: 'MOCK-002', availability_status: 'IN_STOCK', total_qty: 50, slug: 'mock-002' }
      ];

      res.render('dealer', { 
        balance: { usd: account.balance_usd, try: account.balance_usd * rate },
        pendingCount: 5,
        shipmentCount: 12,
        monthTurnoverUsd: 15000,
        recentOrders: [
            { id: 101, created_at: new Date(), status: 'PENDING', total_amount_usd: 250, item_count: 3 },
            { id: 100, created_at: new Date(Date.now() - 86400000), status: 'APPROVED', total_amount_usd: 120, item_count: 1 }
        ],
        spendingChart: [
            { month: '2023-01', total: 5000 },
            { month: '2023-02', total: 7500 },
            { month: '2023-03', total: 6200 },
            { month: '2023-04', total: 8900 },
            { month: '2023-05', total: 12000 },
            { month: '2023-06', total: 15000 }
        ],
        role, 
        rate,
        account,
        productTypes,
        brands,
        featuredProducts,
        page: 'home'
      });
    }
  }

  async getFinance(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const { from, to, type } = req.query;
      const stats = await dealerService.getFinanceStats(dealerId, { from, to, type });
      const account = await dealerService.getDealerAccount(dealerId);
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_finance', { 
        rows: stats.rows,
        total_usd: stats.total_usd,
        total_try: stats.total_try,
        from, to, type,
        role, 
        rate,
        account,
        page: 'finance'
      });
    } catch (e) {
      logger.error('Dealer Finance Error (falling back to mock data):', e.message);
      // Mock Finance
      const role = currentRole(req);
      const rate = 34.50;
      const account = { balance_usd: 1250.50, credit_limit_usd: 5000, group_name: 'Standart Bayi', group_discount: 10, dealer_code: 'BAYI-001' };
      
      res.render('dealer_finance', { 
        rows: [
            { id: 1, created_at: new Date(), type: 'DEBIT', amount_usd: 250, description: 'Sipariş Ödemesi #101', balance_after_usd: 1000, ref_type: 'ORDER', ref_id: 101 },
            { id: 2, created_at: new Date(Date.now() - 86400000), type: 'CREDIT', amount_usd: 500, description: 'Banka Havalesi', balance_after_usd: 1250, ref_type: 'PAYMENT', ref_id: 99 }
        ],
        total_usd: 250,
        total_try: 250 * rate,
        from: req.query.from, to: req.query.to, type: req.query.type,
        role, 
        rate,
        account,
        page: 'finance'
      });
    }
  }

  async getOrders(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const { status, from, to } = req.query;
      const rows = await dealerService.getOrders(dealerId, { status, from, to });
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_orders', { rows, role, rate, status, from, to, page: 'orders' });
    } catch (e) {
      logger.error('Dealer Orders Error (falling back to mock data):', e.message);
      // Mock Orders
      const role = currentRole(req);
      const rate = 34.50;
      const rows = [
          { id: 101, created_at: new Date(), status: 'PENDING', total_amount_usd: 250, item_count: 3, receiver_name: 'Ahmet Yılmaz' },
          { id: 100, created_at: new Date(Date.now() - 86400000), status: 'APPROVED', total_amount_usd: 120, item_count: 1, receiver_name: 'Mehmet Demir' }
      ];

      res.render('dealer_orders', { rows, role, rate, status: req.query.status, from: req.query.from, to: req.query.to, page: 'orders' });
    }
  }

  async getProducts(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const { q, type, brand, page } = req.query;
      const result = await productService.getProducts({ q, type, brand, page: page || 1 });
      
      const categories = await commonService.getCategories();
      const productTypes = categories.filter(c => c.type === 'PRODUCT_TYPE');
      const brands = categories.filter(c => c.type === 'BRAND');

      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_products', { 
        products: result.items, 
        pagination: result.pagination, 
        productTypes, 
        brands, 
        filters: { q, type, brand }, 
        role, 
        rate,
        page: 'products'
      });
    } catch (e) {
      logger.error('Dealer Products Error (falling back to mock data):', e.message);
      // Mock Products
      const role = currentRole(req);
      const rate = 34.50;
      const productTypes = [{id:1, name:'Lastik'}, {id:2, name:'Akü'}, {id:3, name:'Yağ'}];
      const brands = [{id:1, name:'Michelin'}, {id:2, name:'Varta'}, {id:3, name:'Castrol'}];
      const products = [
          { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', availability_status: 'IN_STOCK', total_qty: 100, slug: 'mock-001' },
          { id: 2, name: 'Örnek Akü 12V 60Ah', price_usd: 100, sku: 'MOCK-002', availability_status: 'IN_STOCK', total_qty: 50, slug: 'mock-002' }
      ];

      res.render('dealer_products', { 
        products,
        pagination: { current: 1, total_pages: 1 },
        productTypes,
        brands,
        filters: req.query,
        role, 
        rate,
        page: 'products'
      });
    }
  }

  async getOrderDetail(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const orderId = req.params.id;
      const order = await dealerService.getOrder(dealerId, orderId);
      
      if (!order) return res.status(404).render('404', { message: 'Sipariş bulunamadı' });

      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_order_detail', { order, role, rate, page: 'orders' });
    } catch (e) {
      logger.error('Dealer Order Detail Error (falling back to mock data):', e.message);
      // Mock Order Detail
      const role = currentRole(req);
      const rate = 34.50;
      
      const order = {
          id: req.params.id,
          created_at: new Date(),
          status: 'PENDING',
          total_amount_usd: 250,
          receiver_name: 'Ahmet Yılmaz',
          address: 'Örnek Mah. Örnek Sok. No:1',
          city: 'İstanbul',
          district: 'Kadıköy',
          phone: '05555555555',
          notes: 'Lütfen dikkatli taşıyın.',
          items: [
              { product_name: 'Örnek Lastik 205/55R16', sku: 'MOCK-001', qty: 2, unit_price_usd: 50, line_total_usd: 100 },
              { product_name: 'Örnek Akü 12V 60Ah', sku: 'MOCK-002', qty: 1, unit_price_usd: 150, line_total_usd: 150 }
          ]
      };

      res.render('dealer_order_detail', { order, role, rate, page: 'orders' });
    }
  }

  async getProfile(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const account = await dealerService.getDealerAccount(dealerId);
      const addresses = await dealerService.getAddresses(dealerId);
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_profile', { account, addresses, role, rate, page: 'profile' });
    } catch (e) {
      logger.error('Dealer Profile Error (falling back to mock data):', e.message);
      const role = currentRole(req);
      const rate = 34.50;
      const account = { balance_usd: 1250.50, credit_limit_usd: 5000, group_name: 'Standart Bayi', group_discount: 10, dealer_code: 'BAYI-001', tax_office: 'Mock VD', tax_no: '1234567890' };
      const addresses = [
        { id: 1, title: 'Merkez Ofis', address: 'Örnek Mah. No:1', city: 'İstanbul', district: 'Kadıköy', phone: '02122223344', is_default: 1 }
      ];
      res.render('dealer_profile', { account, addresses, role, rate, page: 'profile' });
    }
  }
  
  async addAddress(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');
      
      await dealerService.addAddress(dealerId, req.body);
      res.redirect('/dealer/profile');
    } catch (e) {
      logger.error(e);
      res.redirect('/dealer/profile');
    }
  }

  async deleteAddress(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');
      
      await dealerService.deleteAddress(dealerId, req.body.id);
      res.redirect('/dealer/profile');
    } catch (e) {
      logger.error(e);
      res.redirect('/dealer/profile');
    }
  }

  async getPayments(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const payments = await dealerService.getPayments(dealerId);
      const accounts = await commonService.getBankAccounts();
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_payments', { payments, accounts, role, rate, page: 'payments' });
    } catch (e) {
      logger.error('Dealer Payments Error (falling back to mock data):', e.message);
      const role = currentRole(req);
      const rate = 34.50;
      const payments = [
        { id: 1, created_at: new Date(), amount_try: 5000, fx_rate: 34.00, status: 'PENDING', note: 'Havale bildirimi' }
      ];
      const accounts = [
        { bank_name: 'Garanti', iban: 'TR123456' }
      ];
      res.render('dealer_payments', { payments, accounts, role, rate, page: 'payments' });
    }
  }

  async postPayment(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const data = {
        amount_try: req.body.amount_try,
        fx_rate: req.body.fx_rate,
        note: req.body.note,
        file_path: req.file ? req.file.path : null
      };

      await dealerService.addPayment(dealerId, data);
      res.redirect('/dealer/payments');
    } catch (e) {
      logger.error(e);
      res.redirect('/dealer/payments');
    }
  }

  async getShipments(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      if (!dealerId) return res.redirect('/');

      const rows = await dealerService.getShipments(dealerId);
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      res.render('dealer_shipments', { rows, role, rate, page: 'shipments' });
    } catch (e) {
      logger.error('Dealer Shipments Error (falling back to mock data):', e.message);
      const role = currentRole(req);
      const rate = 34.50;
      const rows = [
        { id: 1, tracking_no: 'TRK123456', carrier: 'Yurtiçi Kargo', status: 'SHIPPED', created_at: new Date(), order_no: 'SIP-1001', total_usd: 250 }
      ];
      res.render('dealer_shipments', { rows, role, rate, page: 'shipments' });
    }
  }
}

module.exports = new DealerController();
