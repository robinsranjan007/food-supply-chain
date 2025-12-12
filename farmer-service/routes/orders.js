const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, isFarmer } = require('../middleware/authMiddleware');

// Web routes
router.get('/orders', authenticate, isFarmer, orderController.getOrders);
router.post('/orders/:id/status', authenticate, isFarmer, orderController.updateOrderStatus);

// API routes (for other services to create orders)
router.post('/api/orders', orderController.createOrderAPI);

module.exports = router;