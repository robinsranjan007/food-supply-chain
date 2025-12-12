const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, isRestaurant } = require('../middleware/authMiddleware');

// Order routes
router.get('/orders', authenticate, isRestaurant, orderController.getOrders);

// Cart routes
router.post('/cart/add', authenticate, isRestaurant, orderController.addToCart);
router.get('/cart', authenticate, isRestaurant, orderController.viewCart);
router.post('/cart/remove/:product_id', authenticate, isRestaurant, orderController.removeFromCart);

// Checkout
router.post('/checkout', authenticate, isRestaurant, orderController.checkout);

module.exports = router;