const Order = require('../models/Order');
const axios = require('axios');

// @desc    Get all orders for restaurant
// @route   GET /orders
// @access  Private (Restaurant only)
exports.getOrders = async (req, res) => {
  try {
    const restaurant_id = req.user.user_id;
    const orders = await Order.find({ restaurant_id }).sort({ createdAt: -1 });

    res.render('my-orders', {
      user: req.user,
      orders,
      success: req.query.success
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).send('Error loading orders');
  }
};

// @desc    Add product to cart
// @route   POST /cart/add
// @access  Private (Restaurant only)
exports.addToCart = async (req, res) => {
  try {
    const { product_id, quantity } = req.body;
    const axios = require('axios');

    // Initialize session cart if not exists
    if (!req.session.cart) {
      req.session.cart = [];
    }

    // Fetch product details from Farmer Service
    const response = await axios.get(`${process.env.FARMER_SERVICE_URL}/api/products/${product_id}`);
    const product = response.data.data;

    console.log('📦 Adding product to cart:', product.name);
    console.log('   Product ID:', product._id);
    console.log('   Farmer ID:', product.farmer_id?._id || product.farmer_id);
    console.log('   Farmer Name:', product.farmer_id?.name);

    // Check if product already in cart
    const existingItem = req.session.cart.find(item => item.product_id === product_id);

    if (existingItem) {
      existingItem.quantity = parseInt(existingItem.quantity) + parseInt(quantity);
    } else {
      // 🔥 IMPORTANT: Extract farmer_id correctly
      const farmerId = product.farmer_id?._id?.toString() || product.farmer_id?.toString() || null;
      const farmerName = product.farmer_id?.name || product.farmer_id || 'Unknown Farmer';

      console.log('   Extracted Farmer ID:', farmerId);
      console.log('   Extracted Farmer Name:', farmerName);

      req.session.cart.push({
        product_id: product._id.toString(),
        product_name: product.name,
        farmer_id: farmerId, // 🔥 This is the key fix
        farmer_name: farmerName,
        price: product.price,
        unit: product.unit,
        quantity: parseInt(quantity)
      });
    }

    console.log('✅ Cart updated. Total items:', req.session.cart.length);

    res.redirect('/browse-products?success=Product added to cart');
  } catch (error) {
    console.error('Add to cart error:', error);
    res.redirect('/browse-products?error=Error adding product to cart');
  }
};

// @desc    View cart
// @route   GET /cart
// @access  Private (Restaurant only)
exports.viewCart = async (req, res) => {
  try {
    const cart = req.session.cart || [];
    
    // Calculate total
    let total = 0;
    cart.forEach(item => {
      total += item.price * item.quantity;
    });

    res.render('cart', {
      user: req.user,
      cart,
      total,
      success: req.query.success,
      error: req.query.error
    });
  } catch (error) {
    console.error('View cart error:', error);
    res.status(500).send('Error loading cart');
  }
};

// @desc    Remove from cart
// @route   POST /cart/remove/:product_id
// @access  Private (Restaurant only)
exports.removeFromCart = async (req, res) => {
  try {
    const { product_id } = req.params;

    if (req.session.cart) {
      req.session.cart = req.session.cart.filter(item => item.product_id !== product_id);
    }

    res.redirect('/cart?success=Product removed from cart');
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.redirect('/cart?error=Error removing product');
  }
};

// @desc    Checkout - Place order to distributor
// @route   POST /checkout
// @access  Private (Restaurant only)
exports.checkout = async (req, res) => {
  try {
    const { delivery_address, notes } = req.body;
    const cart = req.session.cart || [];

    if (cart.length === 0) {
      return res.redirect('/cart?error=Your cart is empty');
    }

    if (!delivery_address) {
      return res.redirect('/cart?error=Please provide delivery address');
    }

    // Find the single distributor in the system
    const mongoose = require('mongoose');
    const axios = require('axios');
    
    const distributor = await mongoose.connection.db.collection('users').findOne({ 
      role: 'distributor' 
    });

    if (!distributor) {
      return res.redirect('/cart?error=No distributor available in the system');
    }

    console.log('🔍 Found distributor:', distributor.email);

    // Calculate total
    let total_amount = 0;
    cart.forEach(item => {
      total_amount += item.price * item.quantity;
    });

    // Generate order ID
    const order_id = `REST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    console.log('📦 Creating order:', order_id);

    // 🔥 FIX: Ensure all cart items have farmer_id as string
    const productsWithFarmerId = cart.map(item => ({
      product_id: item.product_id,
      product_name: item.product_name,
      farmer_id: item.farmer_id ? item.farmer_id.toString() : null, // 🔥 Convert to string
      farmer_name: item.farmer_name,
      quantity: item.quantity,
      price: item.price,
      unit: item.unit
    }));

    // Create order in restaurant's database
    const order = await Order.create({
      order_id,
      restaurant_id: req.user.user_id,
      distributor_id: distributor._id,
      distributor_name: distributor.name,
      distributor_email: distributor.email,
      products: productsWithFarmerId, // 🔥 Use updated products
      total_amount,
      delivery_address,
      notes,
      status: 'pending'
    });

    console.log('✅ Order saved in restaurant DB');

    // Send order to distributor via API
    try {
     const distributorUrl = process.env.DISTRIBUTOR_SERVICE_URL || 'http://localhost:3000';
  console.log('🚀 Sending order to distributor:', distributorUrl);

  const response = await axios.post(`${distributorUrl}/api/orders`, {
    order_id: order_id, // 🔥 ADD THIS - Send restaurant's order_id
    distributor_id: distributor._id.toString(),
    restaurant_id: req.user.user_id,
    restaurant_name: req.user.name,
    restaurant_email: req.user.email,
    products: productsWithFarmerId,
    delivery_address,
    notes
  }, {
    headers: {
      'Content-Type': 'application/json'
    },
    timeout: 5000
  });

  console.log('✅ Order sent to distributor successfully');
  console.log('Response status:', response.status);


    } catch (apiError) {
      console.error('❌ Error sending order to distributor');
      console.error('Error message:', apiError.message);
      
      if (apiError.response) {
        console.error('Response status:', apiError.response.status);
        console.error('Response data:', apiError.response.data);
      } else if (apiError.request) {
        console.error('No response received from distributor service');
      }
    }

    // Clear cart
    req.session.cart = [];

    res.redirect('/orders?success=Order placed successfully');

  } catch (error) {
    console.error('Checkout error:', error);
    res.redirect('/cart?error=Error placing order');
  }
};
// @desc    Update order status (API endpoint - called by distributor)
// @route   POST /api/orders/update-status
// @access  Public (called by distributor service)
// @desc    Update order status (API endpoint - called by distributor)
// @route   POST /api/orders/update-status
// @access  Public (called by distributor service)
exports.updateOrderStatusAPI = async (req, res) => {
  try {
    console.log('═══════════════════════════════════════');
    console.log('📥 RECEIVED STATUS UPDATE FROM DISTRIBUTOR');
    console.log('═══════════════════════════════════════');

    const { order_id, new_status } = req.body;

    console.log('Looking for order_id:', order_id);
    console.log('New Status:', new_status);

    // 🔥 DEBUG: Find all orders to see what's in the database
    const allOrders = await Order.find({}).limit(5);
    console.log('Sample orders in DB:', allOrders.map(o => ({
      _id: o._id,
      order_id: o.order_id,
      status: o.status
    })));

    // Find order by order_id
    const order = await Order.findOne({ order_id: order_id });

    if (!order) {
      console.error('❌ Order not found with order_id:', order_id);
      
      // Try finding by other fields
      const orderByRestaurant = await Order.findOne({ 
        restaurant_id: req.body.restaurant_id 
      }).sort({ createdAt: -1 });
      
      if (orderByRestaurant) {
        console.log('Found order by restaurant_id:', orderByRestaurant.order_id);
      }

      return res.status(404).json({
        success: false,
        message: 'Order not found',
        searched_for: order_id
      });
    }

    console.log('✅ Found order:', order.order_id);

    // Update status
    order.status = new_status;
    await order.save();

    console.log('✅ Restaurant order updated to:', new_status);
    console.log('═══════════════════════════════════════');

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      data: order
    });

  } catch (error) {
    console.error('❌ Error updating order status:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error updating order status'
    });
  }
};