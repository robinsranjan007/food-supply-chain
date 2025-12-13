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

// 🔥 NEW: Clear cart route
router.get('/cart/clear', authenticate, isRestaurant, (req, res) => {
  req.session.cart = [];
  res.redirect('/browse-products?success=Cart cleared');
});

// Checkout
router.post('/checkout', authenticate, isRestaurant, orderController.checkout);
router.post('/api/orders/update-status', orderController.updateOrderStatusAPI);


module.exports = router;