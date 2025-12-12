const Order = require('../models/Order');

// @desc    Get all orders for farmer
// @route   GET /orders
// @access  Private (Farmer only)
exports.getOrders = async (req, res) => {
  try {
    const farmer_id = req.user.user_id;
    const orders = await Order.find({ farmer_id }).sort({ createdAt: -1 });

    res.render('incoming-orders', {
      user: req.user,
      orders,
      success: req.query.success
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).send('Error loading orders');
  }
};

// @desc    Update order status
// @route   POST /orders/:id/status
// @access  Private (Farmer only)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const farmer_id = req.user.user_id;

    const order = await Order.findOne({
      _id: req.params.id,
      farmer_id
    });

    if (!order) {
      return res.redirect('/orders?error=Order not found');
    }

    order.status = status;
    await order.save();

    res.redirect('/orders?success=Order status updated');
  } catch (error) {
    console.error('Update order status error:', error);
    res.redirect('/orders?error=Error updating order status');
  }
};

// @desc    Create order (API endpoint - called by distributor service)
// @route   POST /api/orders
// @access  Public (will be called by distributor service)
exports.createOrderAPI = async (req, res) => {
  try {
    const { farmer_id, distributor_id, distributor_name, distributor_email, products, delivery_address, notes } = req.body;

    // Calculate total amount
    let total_amount = 0;
    products.forEach(item => {
      total_amount += item.price * item.quantity;
    });

    // Generate order ID
    const order_id = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Create order
    const order = await Order.create({
      order_id,
      farmer_id,
      distributor_id,
      distributor_name,
      distributor_email,
      products,
      total_amount,
      delivery_address,
      notes,
      status: 'pending'
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: order
    });
  } catch (error) {
    console.error('Create order API error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating order'
    });
  }
};