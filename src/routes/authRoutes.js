const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const rateLimit = require('../utils/rateLimit');

// Apply rate limiting to login
const loginLimiter = rateLimit(10, 60000);

router.get('/login', authController.loginPage);
router.post('/login', loginLimiter, authController.login);
router.post('/logout', authController.logout);

module.exports = router;
