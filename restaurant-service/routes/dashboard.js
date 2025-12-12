const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticate, isRestaurant } = require('../middleware/authMiddleware');

// Dashboard routes
router.get('/dashboard', authenticate, isRestaurant, dashboardController.getDashboard);
router.get('/browse-products', authenticate, isRestaurant, dashboardController.browseProducts);

module.exports = router;