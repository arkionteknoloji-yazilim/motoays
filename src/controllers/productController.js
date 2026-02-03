const productService = require('../services/productService');
const logger = require('../logger');
const cache = require('../utils/cache');

class ProductController {
  async getCatalogData(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const typeIdsRaw = req.query.typeIds;
      const brandIdsRaw = req.query.brandIds;
      const status = (req.query.status || '').trim();
      const minUsd = req.query.minUsd ? Number(req.query.minUsd) : null;
      const maxUsd = req.query.maxUsd ? Number(req.query.maxUsd) : null;
      const order = (req.query.order || 'latest');
      const page = Math.max(1, Number(req.query.page || 1));
      const pageSize = Math.max(1, Number(req.query.pageSize || 36));

      // Helper to ensure array
      const toArray = (val) => Array.isArray(val) ? val.map(Number).filter(Boolean) : (val ? [Number(val)].filter(Boolean) : []);

      const filters = {
        q,
        typeIds: toArray(typeIdsRaw),
        brandIds: toArray(brandIdsRaw),
        status,
        minUsd,
        maxUsd,
        order,
        page,
        pageSize
      };

      const cacheKey = JSON.stringify(filters);
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const result = await productService.searchProducts(filters);
      
      cache.set(cacheKey, result);
      res.json(result);
    } catch (e) {
      logger.error(e);
      res.status(500).json({ error: 'Server Error' });
    }
  }
}

module.exports = new ProductController();
