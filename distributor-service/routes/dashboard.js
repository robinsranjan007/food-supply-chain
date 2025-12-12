const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticate, isDistributor } = require('../middleware/authMiddleware');

// Dashboard routes
router.get('/dashboard', authenticate, isDistributor, dashboardController.getDashboard);
router.get('/browse-products', authenticate, isDistributor, dashboardController.browseProducts);

module.exports = router;