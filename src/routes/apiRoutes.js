const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const cartController = require('../controllers/cartController');
const orderController = require('../controllers/orderController');
const rateLimit = require('../utils/rateLimit');

// Rate limiters
const catalogLimiter = rateLimit(60, 30000);
const cartLimiter = rateLimit(30, 30000);
const orderLimiter = rateLimit(10, 60000);

// Product API
router.get('/catalog/data', catalogLimiter, productController.getCatalogData);

// Cart API
router.get('/cart', cartLimiter, cartController.getCart);
router.post('/cart/add', cartLimiter, cartController.addToCart);
router.post('/cart/update', cartLimiter, cartController.updateItem);
router.post('/cart/remove', cartLimiter, cartController.removeItem);

// Order API
router.post('/order/create', orderLimiter, orderController.createOrder);

module.exports = router;
