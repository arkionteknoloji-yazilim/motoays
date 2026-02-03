const express = require('express');
const router = express.Router();
const viewController = require('../controllers/viewController');

router.get('/', viewController.home);
router.get('/catalog', viewController.catalog);
router.get('/catalog/data', viewController.getCatalogData);
router.get('/p/:id', viewController.productDetail); // Short URL
router.get('/product/:id', (req, res) => res.redirect(`/p/${req.params.id}`)); // Legacy redirect
router.get('/cart', viewController.cart);
router.get('/checkout', viewController.checkout);
router.post('/checkout', viewController.checkoutPost);

router.get('/favorites', viewController.getFavorites);
router.post('/favorites/add', viewController.addToFavorites);
router.post('/favorites/remove', viewController.removeFromFavorites);

module.exports = router;
