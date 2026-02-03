const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'uploads/temp/' });
const adminController = require('../controllers/adminController');
const { requireRole } = require('../rbac');
const cmsService = require('../services/cmsService');

// Middleware to inject settings
router.use(async (req, res, next) => {
    try {
        const settings = await cmsService.getSettings();
        res.locals.settings = settings;
    } catch(e) {
        console.error("Settings load error", e);
        res.locals.settings = {};
    }
    next();
});

// All admin routes require 'admin' role
router.use(requireRole(['admin']));

// Dashboard
router.get('/', adminController.getDashboard);
router.get('/dashboard', adminController.getDashboard);

// Products
router.get('/products', adminController.getProducts);
router.get('/products/new', adminController.getProductForm);
router.get('/products/import/template', adminController.getProductImportTemplate);
router.get('/products/import', adminController.getProductImport);
router.post('/products/import', upload.single('file'), adminController.postProductImport);
router.get('/products/:id/edit', adminController.getProductForm);
router.get('/products/:id/delete', adminController.deleteProduct);
router.post('/products/form', upload.array('images', 10), adminController.postProductForm);
router.post('/products/:id', upload.array('images', 10), adminController.postProductForm);

// Stock
router.get('/stock', adminController.getStock);
router.post('/api/products/:id/stock', adminController.updateStock);

// Finance
router.get('/finance', adminController.getFinanceDashboard);
router.get('/finance/transactions', adminController.getFinanceTransactions);
router.get('/finance/statement', adminController.getFinanceStatement);
router.get('/finance/statement/export', adminController.getFinanceStatementExport);
router.get('/finance/settings', adminController.getFinanceSettings);
router.get('/finance/new', adminController.getFinanceNew);
router.post('/finance/new', adminController.postFinanceNew);
router.get('/finance/:id/edit', adminController.getFinanceEdit);
router.post('/finance/:id/edit', adminController.postFinanceEdit);
router.get('/invoices', adminController.getInvoices);
router.get('/payments', adminController.getPayments);

// API
router.get('/api/products/search', adminController.searchProducts);

// Orders
router.get('/orders', adminController.getOrders);
router.get('/orders/:id', adminController.getOrderDetail);
router.get('/orders/:id/edit', adminController.getOrderEdit);
router.post('/orders/:id/edit', adminController.postOrderEdit);
router.post('/orders/:id/status', adminController.updateOrderStatus);
router.post('/orders/:id/delete', adminController.deleteOrder);

// Dealers
router.get('/dealers', adminController.getDealers);
router.get('/dealers/:id/login', adminController.loginAsDealer);

// Categories/Attributes
router.get('/categories', adminController.getCategories);
router.get('/categories/bulk', adminController.getCategoriesBulk);
router.post('/categories/bulk', adminController.postCategoriesBulk);
router.get('/categories/export', adminController.exportCategories);
router.get('/attributes', adminController.getAttributes);

// Reports
router.get('/reports', adminController.getReports);

// Settings
router.get('/settings', adminController.getSettings);
router.post('/settings', adminController.postSettings);

// CMS Routes
router.post('/settings/page', adminController.postPage);
router.get('/settings/page/:id/delete', adminController.deletePage);

router.post('/settings/banner', adminController.postBanner);
router.get('/settings/banner/:id/delete', adminController.deleteBanner);

router.post('/settings/menu', adminController.postMenu);
router.get('/settings/menu/:id/delete', adminController.deleteMenu);

// Media
router.get('/media', adminController.getMedia);
router.post('/media/upload', upload.single('file'), adminController.postMedia);
router.get('/media/delete', adminController.deleteMedia);

// Exports
router.get('/orders/export/excel', adminController.exportOrdersExcel);
router.get('/orders/export/pdf', adminController.exportOrdersPdf);
router.get('/reports/export/excel', adminController.exportReportsExcel);
router.get('/reports/export/pdf', adminController.exportReportsPdf);

module.exports = router;
