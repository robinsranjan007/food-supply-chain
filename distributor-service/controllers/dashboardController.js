const Order = require('../models/Order');
const axios = require('axios');

// @desc    Show distributor dashboard
// @route   GET /dashboard
// @access  Private (Distributor only)
exports.getDashboard = async (req, res) => {
  try {
    const distributor_id = req.user.user_id;

    // Get statistics
    const totalOrdersFromRestaurants = await Order.countDocuments({ 
      distributor_id, 
      order_type: 'from_restaurant' 
    });
    
    const totalOrdersToFarmers = await Order.countDocuments({ 
      distributor_id, 
      order_type: 'to_farmer' 
    });
    
    const pendingOrders = await Order.countDocuments({ 
      distributor_id, 
      order_type: 'from_restaurant',
      status: 'pending' 
    });

    // Calculate total revenue
    const orders = await Order.find({ distributor_id, order_type: 'from_restaurant' });
    const totalRevenue = orders.reduce((sum, order) => sum + order.total_amount, 0);

    // Get recent orders from restaurants
    const recentOrdersFromRestaurants = await Order.find({ 
      distributor_id, 
      order_type: 'from_restaurant' 
    })
      .sort({ createdAt: -1 })
      .limit(5);

    // Get recent orders to farmers
    const recentOrdersToFarmers = await Order.find({ 
      distributor_id, 
      order_type: 'to_farmer' 
    })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render('dashboard', {
      user: req.user,
      stats: {
        totalOrdersFromRestaurants,
        totalOrdersToFarmers,
        pendingOrders,
        totalRevenue
      },
      recentOrdersFromRestaurants,
      recentOrdersToFarmers
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).send('Error loading dashboard');
  }
};

// @desc    Browse products from farmers
// @route   GET /browse-products
// @access  Private (Distributor only)
exports.browseProducts = async (req, res) => {
  try {
    // Fetch products from Farmer Service API
    const response = await axios.get(`${process.env.FARMER_SERVICE_URL}/api/products`);
    const products = response.data.data;

    res.render('browse-products', {  // Make sure this file exists!
      user: req.user,
      products,
      cart: req.session.cart || []
    });
  } catch (error) {
    console.error('Browse products error:', error);
    res.status(500).send('Error loading products');
  }
};