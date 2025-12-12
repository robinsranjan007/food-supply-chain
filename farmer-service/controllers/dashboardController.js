const Product = require('../models/Product');
const Order = require('../models/Order');

// @desc    Show farmer dashboard
// @route   GET /dashboard
// @access  Private (Farmer only)
exports.getDashboard = async (req, res) => {
  try {
    const farmer_id = req.user.user_id;

    // Get statistics
    const totalProducts = await Product.countDocuments({ farmer_id });
    const activeProducts = await Product.countDocuments({ farmer_id, isAvailable: true });
    const totalOrders = await Order.countDocuments({ farmer_id });
    const pendingOrders = await Order.countDocuments({ farmer_id, status: 'pending' });

    // Get recent products
    const recentProducts = await Product.find({ farmer_id })
      .sort({ createdAt: -1 })
      .limit(5);

    // Get recent orders
    const recentOrders = await Order.find({ farmer_id })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render('dashboard', {
      user: req.user,
      stats: {
        totalProducts,
        activeProducts,
        totalOrders,
        pendingOrders
      },
      recentProducts,
      recentOrders
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).send('Error loading dashboard');
  }
};