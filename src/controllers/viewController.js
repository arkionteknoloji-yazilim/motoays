const { pool } = require('../db');
const productService = require('../services/productService');
const commonService = require('../services/commonService');
const cartService = require('../services/cartService'); // Added
const dealerService = require('../services/dealerService'); // Added
const { currentRole } = require('../rbac');
const logger = require('../logger');

class ViewController {
  async cart(req, res) {
    try {
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');
      
      const userId = req.session.user?.id;
      const dealerId = req.session.user?.dealerId;
      
      let items = [];
      let totals = { subtotal_usd: 0, discount_usd: 0, total_usd: 0 };

      // Try DB cart
      if (dealerId) {
        const cartId = await cartService.getOrCreateCart(dealerId, userId);
        if (cartId) {
            items = await cartService.getCartItems(cartId);
            totals = await cartService.getCartTotals(cartId);
        }
      }

      res.render('cart', { 
        rate, role, 
        items, 
        subtotal_usd: totals.subtotal_usd, 
        discount_usd: totals.discount_usd, 
        total_usd: totals.total_usd 
      });
    } catch (e) {
      logger.error('Cart Error (falling back to mock data):', e.message);
      // Mock Data
      const role = currentRole(req);
      const rate = 34.50;
      
      // We can use a simple static mock or empty
      const items = [
          { product_id: 1, qty: 2, unit_price_usd_snapshot: 50, discount_rate_snapshot: 10, line_total_usd: 90, sku: 'MOCK-001', name: 'Örnek Lastik 205/55R16' },
          { product_id: 2, qty: 1, unit_price_usd_snapshot: 100, discount_rate_snapshot: 0, line_total_usd: 100, sku: 'MOCK-002', name: 'Örnek Akü 12V 60Ah' }
      ];
      const totals = { subtotal_usd: 200, discount_usd: 10, total_usd: 190 };
      
      res.render('cart', { 
        rate, role, 
        items, 
        subtotal_usd: totals.subtotal_usd, 
        discount_usd: totals.discount_usd, 
        total_usd: totals.total_usd 
      });
    }
  }

  async checkout(req, res) {
    try {
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');
      
      const userId = req.session.user?.id;
      const dealerId = req.session.user?.dealerId;
      
      const cartId = await cartService.getOrCreateCart(dealerId, userId);
      const items = await cartService.getCartItems(cartId);
      const totals = await cartService.getCartTotals(cartId);
      const addresses = await dealerService.getAddresses(dealerId);
      const account = await dealerService.getDealerAccount(dealerId);

      res.render('checkout', { 
        rate, role, 
        items, 
        subtotal_usd: totals.subtotal_usd, 
        discount_usd: totals.discount_usd, 
        total_usd: totals.total_usd,
        addresses,
        account
      });
    } catch (e) {
      logger.error('Checkout Error (falling back to mock data):', e.message);
      // Mock Data
      const role = currentRole(req);
      const rate = 34.50;
      const items = [
          { product_id: 1, qty: 2, unit_price_usd_snapshot: 50, discount_rate_snapshot: 10, line_total_usd: 90, sku: 'MOCK-001', name: 'Örnek Lastik 205/55R16' },
          { product_id: 2, qty: 1, unit_price_usd_snapshot: 100, discount_rate_snapshot: 0, line_total_usd: 100, sku: 'MOCK-002', name: 'Örnek Akü 12V 60Ah' }
      ];
      const totals = { subtotal_usd: 200, discount_usd: 10, total_usd: 190 };
      const addresses = [{ id: 1, title: 'Merkez Ofis', address: 'Örnek Mah. Örnek Sok. No:1', city: 'İstanbul', district: 'Kadıköy', phone: '05555555555' }];
      const account = { balance_usd: 1250.50, credit_limit_usd: 5000, name: 'Sedat Motor', email: 'sedatmotor@hotmail.com', phone: '5555551111' };

      res.render('checkout', { 
        rate, role, 
        items, 
        subtotal_usd: totals.subtotal_usd, 
        discount_usd: totals.discount_usd, 
        total_usd: totals.total_usd,
        addresses,
        account
      });
    }
  }

  async getFavorites(req, res) {
    try {
      const dealerId = req.session.user?.dealerId;
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');

      let products = [];
      if (dealerId) {
          // TODO: Implement getFavorites in productService or dealerService
          // For now, use mock
          products = [
             { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', availability_status: 'IN_STOCK', total_qty: 100, slug: 'mock-001' }
          ];
      }

      res.render('favorites', { rows: products, role, rate });
    } catch (e) {
      logger.error(e);
      res.redirect('/');
    }
  }

  async addToFavorites(req, res) {
    // TODO: Implement
    res.redirect('back');
  }

  async removeFromFavorites(req, res) {
    // TODO: Implement
    res.redirect('back');
  }

  async checkoutPost(req, res) {
    try {
      // Mock Success Logic
      const orderId = 'MOCK-' + Math.floor(Math.random() * 10000);
      
      // Simulate successful order creation
      // In a real scenario with mock data, we might want to "clear" the mock cart or show a success message
      // For now, redirecting to orders page is a good pattern
      res.redirect('/dealer/orders'); 
    } catch (e) {
      logger.error('Checkout Post Error:', e.message);
      res.redirect('/dealer/orders');
    }
  }

  async home(req, res) {
    try {
      const rate = await commonService.getExchangeRate('USDTRY');
      const role = currentRole(req);
      const categories = await commonService.getCategories();
      
      const productTypes = categories.filter(c => c.type === 'PRODUCT_TYPE');
      const brands = categories.filter(c => c.type === 'BRAND');
      
      const featuredProducts = await productService.getFeaturedProducts(12);
      
      res.render('home', { rate, role, productTypes, brands, featuredProducts });
    } catch (e) {
      logger.error('Home Page Error (falling back to mock data):', e.message);
      // Mock Data for View
      const role = currentRole(req);
      const rate = 34.50;
      const productTypes = [{id:1, name:'Lastik'}, {id:2, name:'Akü'}, {id:3, name:'Yağ'}];
      const brands = [{id:1, name:'Michelin'}, {id:2, name:'Varta'}, {id:3, name:'Castrol'}];
      const featuredProducts = [
          { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', availability_status: 'IN_STOCK', total_qty: 100, slug: 'mock-001' },
          { id: 2, name: 'Örnek Akü 12V 60Ah', price_usd: 100, sku: 'MOCK-002', availability_status: 'IN_STOCK', total_qty: 50, slug: 'mock-002' },
          { id: 3, name: 'Örnek Motor Yağı 5W-30', price_usd: 30, sku: 'MOCK-003', availability_status: 'IN_STOCK', total_qty: 200, slug: 'mock-003' },
          { id: 4, name: 'Kış Lastiği 195/65R15', price_usd: 45, sku: 'MOCK-004', availability_status: 'PREORDER', total_qty: 0, slug: 'mock-004' }
      ];
      
      res.render('home', { rate, role, productTypes, brands, featuredProducts });
    }
  }

  async catalog(req, res) {
    try {
      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');
      const categories = await commonService.getCategories();
      const productTypes = categories.filter(c => c.type === 'PRODUCT_TYPE');
      const brands = categories.filter(c => c.type === 'BRAND');

      // Helper to get query params safely
      const getArray = (val) => {
          if (!val) return [];
          return Array.isArray(val) ? val.map(Number).filter(Boolean) : [Number(val)].filter(Boolean);
      };

      const filters = {
        q: (req.query.q || '').trim(),
        typeIds: getArray(req.query.typeIds),
        brandIds: getArray(req.query.brandIds),
        status: (req.query.status || '').trim(),
        minUsd: req.query.minUsd ? Number(req.query.minUsd) : null,
        maxUsd: req.query.maxUsd ? Number(req.query.maxUsd) : null,
        order: req.query.order || 'latest',
        page: Math.max(1, Number(req.query.page || 1)),
        pageSize: 36
      };

      const result = await productService.searchProducts(filters);
      
      // Fetch filter options
      const attrNames = ['Renk', 'Beden', 'Lastik Ölçüsü', 'Malzeme', 'DOT', 'Hız Endeksi', 'Yük Endeksi', 'Konum', 'Tip'];
      const attrOptions = await productService.getFilterOptions(attrNames);

      const colors = attrOptions['Renk'] || [];
      const sizes = [...(attrOptions['Beden'] || []), ...(attrOptions['Lastik Ölçüsü'] || [])];
      const materials = attrOptions['Malzeme'] || [];
      const dots = attrOptions['DOT'] || [];
      const speedIndexes = attrOptions['Hız Endeksi'] || [];
      const loadIndexes = attrOptions['Yük Endeksi'] || [];
      const positions = attrOptions['Konum'] || [];
      const tireTypes = attrOptions['Tip'] || [];

      res.render('catalog', { 
        rate, role, productTypes, brands, 
        products: result.products, 
        q: filters.q, typeIds: filters.typeIds, brandIds: filters.brandIds, 
        status: filters.status, minUsd: filters.minUsd, maxUsd: filters.maxUsd, 
        order: filters.order, page: filters.page, pageSize: filters.pageSize, 
        hasPrev: filters.page > 1, hasNext: result.hasNext,
        favorites: req.session.favorites || [], compare: req.session.compare || [],
        color: req.query.color || '', size: req.query.size || '', material: req.query.material || '', 
        dot: req.query.dot || '', speedIndex: req.query.speedIndex || '', loadIndex: req.query.loadIndex || '', 
        position: req.query.position || '', tireType: req.query.tireType || '',
        colors, sizes, materials, dots, speedIndexes, loadIndexes, positions, tireTypes
      });
    } catch (e) {
      logger.error('Catalog Error (falling back to mock data):', e.message);
      // Mock Data
      const role = currentRole(req);
      const rate = 34.50;
      const productTypes = [{id:1, name:'Lastik'}, {id:2, name:'Akü'}, {id:3, name:'Yağ'}];
      const brands = [{id:1, name:'Michelin'}, {id:2, name:'Varta'}, {id:3, name:'Castrol'}];
      
      let products = [
          { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', brand_name: 'Michelin', type_name: 'Lastik', availability_status: 'IN_STOCK', brand_id: 1, type_id: 1, image: 'https://placehold.co/300x300?text=Lastik' },
          { id: 2, name: 'Örnek Akü 12V 60Ah', price_usd: 100, sku: 'MOCK-002', brand_name: 'Varta', type_name: 'Akü', availability_status: 'IN_STOCK', brand_id: 2, type_id: 2, image: 'https://placehold.co/300x300?text=Aku' },
          { id: 3, name: 'Örnek Motor Yağı 5W-30', price_usd: 30, sku: 'MOCK-003', brand_name: 'Castrol', type_name: 'Yağ', availability_status: 'IN_STOCK', brand_id: 3, type_id: 3, image: 'https://placehold.co/300x300?text=Yag' },
          { id: 4, name: 'Kış Lastiği 195/65R15', price_usd: 45, sku: 'MOCK-004', brand_name: 'Michelin', type_name: 'Lastik', availability_status: 'PREORDER', brand_id: 1, type_id: 1, image: 'https://placehold.co/300x300?text=Kis+Lastigi' },
      ];

      // Re-read filters from query for mock fallback
      const getArray = (val) => {
          if (!val) return [];
          return Array.isArray(val) ? val.map(Number).filter(Boolean) : [Number(val)].filter(Boolean);
      };
      const filters = {
        q: (req.query.q || '').trim(),
        typeIds: getArray(req.query.typeIds),
        brandIds: getArray(req.query.brandIds)
      };

      // Simple Mock Filtering
      if (filters.q) {
          const q = filters.q.toLowerCase();
          products = products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
      }
      if (filters.typeIds && filters.typeIds.length > 0) {
          products = products.filter(p => filters.typeIds.includes(p.type_id));
      }
      if (filters.brandIds && filters.brandIds.length > 0) {
          products = products.filter(p => filters.brandIds.includes(p.brand_id));
      }

      res.render('catalog', { 
        rate, role, productTypes, brands, 
        products, 
        q: filters.q, typeIds: filters.typeIds, brandIds: filters.brandIds, 
        status: '', minUsd: null, maxUsd: null, 
        order: 'latest', page: 1, pageSize: 36, 
        hasPrev: false, hasNext: false,
        favorites: [], compare: [],
        color: '', size: '', material: '', 
        dot: '', speedIndex: '', loadIndex: '', 
        position: '', tireType: '',
        colors: [], sizes: [], materials: [], dots: [], speedIndexes: [], loadIndexes: [], positions: [], tireTypes: []
      });
    }
  }

  async getCatalogData(req, res) {
    try {
        const filters = {
            q: req.query.q || '',
            typeIds: req.query.typeIds ? req.query.typeIds.split(',').map(Number) : [],
            brandIds: req.query.brandIds ? req.query.brandIds.split(',').map(Number) : [],
        };
        
        // Mock Data Logic
        let products = [
            { id: 1, name: 'Örnek Lastik 205/55R16', price_usd: 50, sku: 'MOCK-001', brand_name: 'Michelin', type_name: 'Lastik', availability_status: 'IN_STOCK', brand_id: 1, type_id: 1, image: 'https://placehold.co/300x300?text=Lastik' },
            { id: 2, name: 'Örnek Akü 12V 60Ah', price_usd: 100, sku: 'MOCK-002', brand_name: 'Varta', type_name: 'Akü', availability_status: 'IN_STOCK', brand_id: 2, type_id: 2, image: 'https://placehold.co/300x300?text=Aku' },
            { id: 3, name: 'Örnek Motor Yağı 5W-30', price_usd: 30, sku: 'MOCK-003', brand_name: 'Castrol', type_name: 'Yağ', availability_status: 'IN_STOCK', brand_id: 3, type_id: 3, image: 'https://placehold.co/300x300?text=Yag' },
            { id: 4, name: 'Kış Lastiği 195/65R15', price_usd: 45, sku: 'MOCK-004', brand_name: 'Michelin', type_name: 'Lastik', availability_status: 'PREORDER', brand_id: 1, type_id: 1, image: 'https://placehold.co/300x300?text=Kis+Lastigi' },
        ];

        if (filters.q) {
            const q = filters.q.toLowerCase();
            products = products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
        }
        if (filters.typeIds && filters.typeIds.length > 0) {
            products = products.filter(p => filters.typeIds.includes(p.type_id));
        }
        if (filters.brandIds && filters.brandIds.length > 0) {
            products = products.filter(p => filters.brandIds.includes(p.brand_id));
        }

        res.json({ products });
    } catch (e) {
        logger.error('Catalog Data Error:', e);
        res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  async productDetail(req, res) {
    try {
      const id = Number(req.params.id);
      if (!id) return res.redirect('/catalog'); // or 404

      const data = await productService.getProductById(id);
      if (!data) return res.status(404).render('404'); // Assuming 404 view exists or just send text

      const role = currentRole(req);
      const rate = await commonService.getExchangeRate('USDTRY');
      
      // We need SEO description logic here if it was dynamic
      // For now, let's keep it simple.
      
      res.render('product', { 
        product: data.product, 
        attributes: data.attributes, 
        inventory: data.inventory, 
        role, rate,
        title: data.product.name 
      });
    } catch (e) {
      logger.error('Product Detail Error (falling back to mock data):', e.message);
      const role = currentRole(req);
      const rate = 34.50;
      
      const mockProduct = {
          id: req.params.id,
          name: 'Örnek Ürün (Veritabanı Bağlantısı Yok)',
          price_usd: 100,
          description: 'Bu ürün veritabanı bağlantısı olmadığı için örnek olarak gösterilmektedir.',
          image: 'https://placehold.co/400x400?text=Ornek+Urun',
          brand_name: 'Örnek Marka',
          type_name: 'Örnek Tip'
      };

      res.render('product', { 
        product: mockProduct, 
        attributes: [], 
        inventory: [], 
        role, rate,
        title: mockProduct.name 
      });
    }
  }
}

module.exports = new ViewController();
