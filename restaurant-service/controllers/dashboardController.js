const Order = require('../models/Order');
const axios = require('axios');

// @desc    Show restaurant dashboard
// @route   GET /dashboard
// @access  Private (Restaurant only)
exports.getDashboard = async (req, res) => {
  try {
    const restaurant_id = req.user.user_id;

    // Get statistics
    const totalOrders = await Order.countDocuments({ restaurant_id });
    const pendingOrders = await Order.countDocuments({ restaurant_id, status: 'pending' });
    const deliveredOrders = await Order.countDocuments({ restaurant_id, status: 'delivered' });

    // Calculate total spent
    const orders = await Order.find({ restaurant_id });
    const totalSpent = orders.reduce((sum, order) => sum + order.total_amount, 0);

    // Get recent orders
    const recentOrders = await Order.find({ restaurant_id })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render('dashboard', {
      user: req.user,
      stats: {
        totalOrders,
        pendingOrders,
        deliveredOrders,
        totalSpent
      },
      recentOrders
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).send('Error loading dashboard');
  }
};

// @desc    Browse products from farmers
// @route   GET /browse-products
// @access  Private (Restaurant only)
exports.browseProducts = async (req, res) => {
  try {
    const axios = require('axios');
    
    // Fetch products from Farmer Service API
    const response = await axios.get(`${process.env.FARMER_SERVICE_URL}/api/products`);
    const products = response.data.data;

    // 🔥 DEBUG: Log products to see what we receive
    console.log('📦 Fetched products:', products.length);
    if (products.length > 0) {
      console.log('First product data:', JSON.stringify(products[0], null, 2));
      console.log('isAvailable:', products[0].isAvailable);
      console.log('quantity:', products[0].quantity);
    }

    res.render('browse-products', {
      user: req.user,
      products,
      cart: req.session.cart || []
    });
  } catch (error) {
    console.error('Browse products error:', error);
    res.status(500).send('Error loading products');
  }
};