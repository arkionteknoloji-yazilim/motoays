const express = require('express');
const router = express.Router();
const dealerController = require('../controllers/dealerController');
const { requireRole } = require('../rbac');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure Multer for payment receipts
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = 'public/uploads/payments';
    if (!fs.existsSync(dir)){
        fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    const filetypes = /jpeg|jpg|png|pdf/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only images and PDF files are allowed!'));
  }
});

router.use(requireRole(['dealer', 'subdealer', 'admin']));

router.get('/dashboard', dealerController.getDashboard);
router.get('/', dealerController.getDashboard); // Default to dashboard
router.get('/finance', dealerController.getFinance);

// Payments
router.get('/payments', dealerController.getPayments);
router.post('/payments/upload', upload.single('file'), dealerController.postPayment);

// Shipments
router.get('/shipments', dealerController.getShipments);

router.get('/orders/:id', dealerController.getOrderDetail);
router.get('/orders', dealerController.getOrders);
router.get('/profile', dealerController.getProfile);
router.post('/address/add', dealerController.addAddress);
router.post('/address/delete', dealerController.deleteAddress);

module.exports = router;
