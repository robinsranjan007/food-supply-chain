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

    // Initialize session cart if not exists
    if (!req.session.cart) {
      req.session.cart = [];
    }

    // Fetch product details from Farmer Service
    const response = await axios.get(`${process.env.FARMER_SERVICE_URL}/api/products/${product_id}`);
    const product = response.data.data;

    // Check if product already in cart
    const existingItem = req.session.cart.find(item => item.product_id === product_id);

    if (existingItem) {
      existingItem.quantity = parseInt(existingItem.quantity) + parseInt(quantity);
    } else {
      req.session.cart.push({
        product_id: product._id.toString(),
        product_name: product.name,
        farmer_id: product.farmer_id._id,
        farmer_name: product.farmer_id.name,
        price: product.price,
        unit: product.unit,
        quantity: parseInt(quantity)
      });
    }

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
    const { distributor_id, delivery_address, notes } = req.body;
    const cart = req.session.cart || [];

    if (cart.length === 0) {
      return res.redirect('/cart?error=Your cart is empty');
    }

    if (!distributor_id || !delivery_address) {
      return res.redirect('/cart?error=Please provide distributor and delivery address');
    }

    // Calculate total
    let total_amount = 0;
    cart.forEach(item => {
      total_amount += item.price * item.quantity;
    });

    // Generate order ID
    const order_id = `REST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // For now, we'll use dummy distributor info (we'll update this when distributor service is ready)
    const distributor_name = "Sample Distributor";
    const distributor_email = "distributor@example.com";

    // Create order in restaurant's database
    const order = await Order.create({
      order_id,
      restaurant_id: req.user.user_id,
      distributor_id,
      distributor_name,
      distributor_email,
      products: cart,
      total_amount,
      delivery_address,
      notes,
      status: 'pending'
    });

    // Clear cart
    req.session.cart = [];

    res.redirect('/orders?success=Order placed successfully');
  } catch (error) {
    console.error('Checkout error:', error);
    res.redirect('/cart?error=Error placing order');
  }
};