const orderService = require('../services/orderService');
const cartService = require('../services/cartService');
const commonService = require('../services/commonService');
const logger = require('../logger');
const { currentRole } = require('../rbac');

class OrderController {
  async createOrder(req, res) {
    try {
      const { shipDetails } = req.body;
      const userId = req.session.user?.id;
      const dealerId = req.session.user?.dealerId;
      const role = currentRole(req);

      if (!dealerId) return res.status(401).json({ error: 'Unauthorized' });

      const cartId = await cartService.getOrCreateCart(dealerId, userId);
      const fxRate = await commonService.getExchangeRate('USDTRY') || 1.0;

      const result = await orderService.createOrder(dealerId, userId, role, cartId, shipDetails, fxRate);
      
      res.json({ success: true, orderId: result.orderId, orderNo: result.orderNo });
    } catch (e) {
      logger.error(e);
      res.status(500).json({ error: e.message || 'Server Error' });
    }
  }
}

module.exports = new OrderController();
