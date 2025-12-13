const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, isDistributor } = require('../middleware/authMiddleware');

// Web routes
router.get('/orders/from-restaurants', authenticate, isDistributor, orderController.getOrdersFromRestaurants);
router.get('/orders/to-farmers', authenticate, isDistributor, orderController.getOrdersToFarmers);
router.post('/orders/:id/status', authenticate, isDistributor, orderController.updateOrderStatus);

// Confirm order from restaurant
router.post('/orders/:id/confirm', authenticate, isDistributor, orderController.confirmOrder);

// 🔥 NEW: Mark farmer order as delivered
router.post('/orders/:id/mark-delivered', authenticate, isDistributor, orderController.markOrderDelivered);

// Cart routes
router.post('/cart/add', authenticate, isDistributor, orderController.addToCart);
router.get('/cart', authenticate, isDistributor, orderController.viewCart);
router.post('/cart/remove/:product_id', authenticate, isDistributor, orderController.removeFromCart);

// Checkout
router.post('/checkout', authenticate, isDistributor, orderController.checkout);

// API routes
router.post('/api/orders', orderController.receiveOrderFromRestaurant);
router.post('/api/orders/farmer-confirmed', orderController.receiveFarmerConfirmation); 

module.exports = router;