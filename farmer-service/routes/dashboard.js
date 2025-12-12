const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticate, isFarmer } = require('../middleware/authMiddleware');

// Dashboard route
router.get('/dashboard', authenticate, isFarmer, dashboardController.getDashboard);

module.exports = router;