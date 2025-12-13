const Order = require('../models/Order');
const axios = require('axios');

 
// @desc    Get orders from restaurants
// @route   GET /orders/from-restaurants
// @access  Private (Distributor only)
exports.getOrdersFromRestaurants = async (req, res) => {
  try {
    const distributor_id = req.user.user_id;
    
    // 🔥 CHANGED: Only show PENDING orders (not confirmed ones)
    const orders = await Order.find({ 
      distributor_id, 
      order_type: 'from_restaurant',
      status: 'pending' // Only pending orders
    }).sort({ createdAt: -1 });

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
// @desc    Get orders to farmers
// @route   GET /orders/to-farmers
// @access  Private (Distributor only)
exports.getOrdersToFarmers = async (req, res) => {
  try {
    const distributor_id = req.user.user_id;
    const orders = await Order.find({ 
      distributor_id, 
      order_type: 'to_farmer' 
    }).sort({ createdAt: -1 });

    res.render('orders-to-farmers', {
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
// @access  Private (Distributor only)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const distributor_id = req.user.user_id;

    const order = await Order.findOne({
      _id: req.params.id,
      distributor_id
    });

    if (!order) {
      return res.redirect('/orders/from-restaurants?error=Order not found');
    }

    order.status = status;
    await order.save();

    const redirectUrl = order.order_type === 'from_restaurant' 
      ? '/orders/from-restaurants' 
      : '/orders/to-farmers';

    res.redirect(`${redirectUrl}?success=Order status updated`);
  } catch (error) {
    console.error('Update order status error:', error);
    res.redirect('/orders/from-restaurants?error=Error updating order status');
  }
};

// @desc    Add product to cart (for ordering from farmers)
// @route   POST /cart/add
// @access  Private (Distributor only)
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
        farmer_email: product.farmer_id.email,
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
// @access  Private (Distributor only)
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
// @access  Private (Distributor only)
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

// @desc    Checkout - Place order to farmer
// @route   POST /checkout
// @access  Private (Distributor only)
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

    // Group products by farmer
    const ordersByFarmer = {};
    cart.forEach(item => {
      if (!ordersByFarmer[item.farmer_id]) {
        ordersByFarmer[item.farmer_id] = {
          farmer_id: item.farmer_id,
          farmer_name: item.farmer_name,
          farmer_email: item.farmer_email,
          products: []
        };
      }
      ordersByFarmer[item.farmer_id].products.push(item);
    });

    // Create orders for each farmer
    const createdOrders = [];
    for (const farmerId in ordersByFarmer) {
      const farmerOrder = ordersByFarmer[farmerId];
      
      // Calculate total for this farmer
      let total_amount = 0;
      farmerOrder.products.forEach(item => {
        total_amount += item.price * item.quantity;
      });

      // Generate order ID
      const order_id = `DIST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      // Create order in distributor's database
      const order = await Order.create({
        order_id,
        distributor_id: req.user.user_id,
        farmer_id: farmerOrder.farmer_id,
        farmer_name: farmerOrder.farmer_name,
        farmer_email: farmerOrder.farmer_email,
        order_type: 'to_farmer',
        products: farmerOrder.products.map(p => ({
          product_id: p.product_id,
          product_name: p.product_name,
          quantity: p.quantity,
          price: p.price,
          unit: p.unit
        })),
        total_amount,
        delivery_address,
        notes,
        status: 'pending'
      });

      // Send order to Farmer Service API
      try {
        await axios.post(`${process.env.FARMER_SERVICE_URL}/api/orders`, {
          farmer_id: farmerOrder.farmer_id,
          distributor_id: req.user.user_id,
          distributor_name: req.user.name,
          distributor_email: req.user.email,
          products: farmerOrder.products.map(p => ({
            product_id: p.product_id,
            product_name: p.product_name,
            quantity: p.quantity,
            price: p.price,
            unit: p.unit
          })),
          delivery_address,
          notes
        });
        
        createdOrders.push(order);
      } catch (apiError) {
        console.error('Error sending order to farmer service:', apiError);
      }
    }

    // Clear cart
    req.session.cart = [];

    res.redirect('/orders/to-farmers?success=Orders placed successfully');
  } catch (error) {
    console.error('Checkout error:', error);
    res.redirect('/cart?error=Error placing order');
  }
};

// @desc    Receive order from restaurant (API endpoint)
// @route   POST /api/orders
// @access  Public (called by restaurant service)
// @desc    Receive order from restaurant (API endpoint)
// @route   POST /api/orders
// @access  Public (called by restaurant service)
exports.receiveOrderFromRestaurant = async (req, res) => {
  try {
    console.log('═══════════════════════════════════════');
    console.log('📥 RECEIVED ORDER FROM RESTAURANT');
    console.log('═══════════════════════════════════════');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { 
      order_id,  // 🔥 ADD THIS - Receive restaurant's order_id
      distributor_id, 
      restaurant_id, 
      restaurant_name, 
      restaurant_email, 
      products, 
      delivery_address, 
      notes 
    } = req.body;

    // Validate required fields
    if (!distributor_id || !restaurant_id || !restaurant_name || !products || !delivery_address) {
      console.error('❌ Missing required fields');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Calculate total amount
    let total_amount = 0;
    products.forEach(item => {
      total_amount += item.price * item.quantity;
    });

    console.log('💰 Total amount:', total_amount);
    console.log('📦 Restaurant order ID:', order_id); // 🔥 Log it

    // 🔥 CHANGED: Use restaurant's order_id instead of generating new one
    const final_order_id = order_id || `REST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    console.log('📦 Saving as order ID:', final_order_id);

    // Create order in distributor database
    const order = await Order.create({
      order_id: final_order_id,  // 🔥 Use restaurant's order_id
      distributor_id,
      restaurant_id,
      restaurant_name,
      restaurant_email,
      order_type: 'from_restaurant',
      products,
      total_amount,
      delivery_address,
      notes,
      status: 'pending'
    });

    console.log('✅ Order saved in distributor DB');
    console.log('Order ID:', order.order_id);
    console.log('═══════════════════════════════════════');

    res.status(201).json({
      success: true,
      message: 'Order received successfully',
      data: order
    });

  } catch (error) {
    console.log('═══════════════════════════════════════');
    console.error('❌ ERROR RECEIVING ORDER');
    console.error('Error:', error.message);
    console.error('═══════════════════════════════════════');
    
    res.status(500).json({
      success: false,
      message: 'Error receiving order',
      error: error.message
    });
  }
};


// @desc    Confirm order from restaurant (creates orders to farmers automatically)
// @route   POST /orders/:id/confirm
// @access  Private (Distributor only)
exports.confirmOrder = async (req, res) => {
  try {
    const distributor_id = req.user.user_id;
    const order_id = req.params.id;

    console.log('═══════════════════════════════════════');
    console.log('🔔 CONFIRMING RESTAURANT ORDER');
    console.log('Order ID:', order_id);
    console.log('═══════════════════════════════════════');

    // Find the restaurant order
    const restaurantOrder = await Order.findOne({
      _id: order_id,
      distributor_id,
      order_type: 'from_restaurant'
    });

    if (!restaurantOrder) {
      return res.redirect('/orders/from-restaurants?error=Order not found');
    }

    if (restaurantOrder.status !== 'pending') {
      return res.redirect('/orders/from-restaurants?error=Order already processed');
    }

    // Group products by farmer
    const productsByFarmer = {};
    
    restaurantOrder.products.forEach(product => {
      const farmerId = product.farmer_id || 'unknown';
      
      if (!productsByFarmer[farmerId]) {
        productsByFarmer[farmerId] = {
          farmer_id: farmerId,
          farmer_name: product.farmer_name || 'Unknown Farmer',
          products: []
        };
      }
      
      productsByFarmer[farmerId].products.push({
        product_id: product.product_id,
        product_name: product.product_name,
        quantity: product.quantity,
        price: product.price,
        unit: product.unit
      });
    });

    console.log('📦 Grouped products by farmer:', Object.keys(productsByFarmer).length, 'farmers');

    const axios = require('axios');
    const farmerOrderIds = [];

    // Create orders to each farmer
    for (const farmerId in productsByFarmer) {
      const farmerData = productsByFarmer[farmerId];
      
      console.log('-------------------------------------------');
      console.log('🚀 Creating order for farmer:', farmerData.farmer_name);
      
      // Calculate total for this farmer
      let farmerTotal = 0;
      farmerData.products.forEach(p => {
        farmerTotal += p.price * p.quantity;
      });

      console.log('💰 Farmer order total:', farmerTotal);

      // Generate order ID for farmer
      const farmerOrderId = `DIST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      // Create order in distributor's database (to farmer)
      const farmerOrder = await Order.create({
        order_id: farmerOrderId,
        distributor_id: req.user.user_id,
        farmer_id: farmerId,
        farmer_name: farmerData.farmer_name,
        farmer_email: null,
        order_type: 'to_farmer',
        products: farmerData.products,
        total_amount: farmerTotal,
        delivery_address: 'Central Warehouse',
        notes: `For restaurant order: ${restaurantOrder.order_id}`,
        status: 'pending',
        linked_restaurant_order: restaurantOrder._id
      });

      console.log('✅ Order saved in distributor DB:', farmerOrderId);

      farmerOrderIds.push(farmerOrderId);

      // Send order to Farmer Service API
      try {
        const farmerServiceUrl = process.env.FARMER_SERVICE_URL || 'http://localhost:4000';
        
        console.log('🚀 Sending order to farmer service:', farmerServiceUrl);

        const farmerResponse = await axios.post(`${farmerServiceUrl}/api/orders`, {
          farmer_id: farmerId,
          distributor_id: req.user.user_id,
          distributor_name: req.user.name,
          distributor_email: req.user.email,
          products: farmerData.products,
          delivery_address: 'Central Warehouse',
          notes: `For restaurant: ${restaurantOrder.restaurant_name}`,
          
        }, {
          headers: { 'Content-Type': 'application/json' },
          timeout: 5000
        });

        console.log('✅ Order sent to farmer service successfully');
        console.log('Response:', farmerResponse.data);

      } catch (apiError) {
        console.error('❌ Error sending order to farmer service:', apiError.message);
        if (apiError.response) {
          console.error('Response:', apiError.response.data);
        }
        // Continue anyway - order saved in distributor DB
      }
    }

    // Update restaurant order status
    restaurantOrder.status = 'confirmed';
    restaurantOrder.linked_farmer_orders = farmerOrderIds;
    await restaurantOrder.save();

    console.log('✅ Restaurant order confirmed:', restaurantOrder.order_id);
    console.log('✅ Created', farmerOrderIds.length, 'farmer orders');
    console.log('═══════════════════════════════════════');

    res.redirect('/orders/from-restaurants?success=Order confirmed and sent to farmers');

  } catch (error) {
    console.error('❌ Confirm order error:', error);
    res.redirect('/orders/from-restaurants?error=Error confirming order');
  }
};

 
// @desc    Mark order as delivered (updates restaurant order to delivered)
// @route   POST /orders/:id/mark-delivered
// @access  Private (Distributor only)
exports.markOrderDelivered = async (req, res) => {
  try {
    const distributor_id = req.user.user_id;
    const order_id = req.params.id;

    console.log('═══════════════════════════════════════');
    console.log('📦 MARKING ORDER AS DELIVERED');
    console.log('Order ID:', order_id);
    console.log('═══════════════════════════════════════');

    // Find the farmer order
    const farmerOrder = await Order.findOne({
      _id: order_id,
      distributor_id,
      order_type: 'to_farmer'
    });

    if (!farmerOrder) {
      return res.redirect('/orders/to-farmers?error=Order not found');
    }

    if (farmerOrder.status === 'delivered') {
      return res.redirect('/orders/to-farmers?error=Order already marked as delivered');
    }

    // Update farmer order status
    farmerOrder.status = 'delivered';
    await farmerOrder.save();

    console.log('✅ Farmer order marked as delivered');

    // Find linked restaurant order in distributor DB
    if (farmerOrder.linked_restaurant_order) {
      const restaurantOrder = await Order.findById(farmerOrder.linked_restaurant_order);
      
      if (restaurantOrder) {
        console.log('📦 Updating linked restaurant order in distributor DB:', restaurantOrder.order_id);
        
        restaurantOrder.status = 'delivered';
        await restaurantOrder.save();
        
        console.log('✅ Restaurant order updated in distributor DB');

        // 🔥 NEW: Call Restaurant Service API to update their database
        try {
          const restaurantUrl = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:6001';
          
          console.log('🚀 Notifying restaurant service...');
          console.log('   Restaurant URL:', restaurantUrl);
          console.log('   Order ID to update:', restaurantOrder.order_id);

          await axios.post(`${restaurantUrl}/api/orders/update-status`, {
            order_id: restaurantOrder.order_id,
            new_status: 'delivered'
          }, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 5000
          });

          console.log('✅ Restaurant service notified successfully');

        } catch (apiError) {
          console.error('❌ Error notifying restaurant service:', apiError.message);
          if (apiError.response) {
            console.error('   Response:', apiError.response.data);
          }
          // Continue anyway
        }
      }
    }

    console.log('═══════════════════════════════════════');

    res.redirect('/orders/to-farmers?success=Order marked as delivered and restaurant notified');

  } catch (error) {
    console.error('❌ Mark delivered error:', error);
    res.redirect('/orders/to-farmers?error=Error marking order as delivered');
  }
};

// @desc    Receive farmer confirmation (API endpoint)
// @route   POST /api/orders/farmer-confirmed
// @access  Public (called by farmer service)
// @desc    Receive farmer confirmation (API endpoint)
// @route   POST /api/orders/farmer-confirmed
// @access  Public (called by farmer service)
exports.receiveFarmerConfirmation = async (req, res) => {
  try {
    console.log('═══════════════════════════════════════');
    console.log('📥 FARMER CONFIRMED ORDER');
    console.log('═══════════════════════════════════════');

    const { farmer_id, distributor_id } = req.body;

    console.log('Farmer ID:', farmer_id);
    console.log('Distributor ID:', distributor_id);

    // 🔥 FIX: Find by farmer_id and distributor_id, not by order_id
    const order = await Order.findOne({
      farmer_id: farmer_id,
      distributor_id: distributor_id,
      order_type: 'to_farmer',
      status: 'pending'
    }).sort({ createdAt: -1 }); // Get the most recent pending order

    if (!order) {
      console.error('❌ Order not found');
      console.error('   Searched for: farmer_id =', farmer_id, ', distributor_id =', distributor_id);
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    console.log('✅ Found order:', order.order_id);

    // Update status to confirmed
    order.status = 'confirmed';
    await order.save();

    console.log('✅ Distributor order updated to confirmed');
    console.log('Order ID:', order.order_id);
    console.log('═══════════════════════════════════════');

    res.status(200).json({
      success: true,
      message: 'Order status updated to confirmed',
      data: order
    });

  } catch (error) {
    console.error('❌ Error receiving farmer confirmation:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error updating order status'
    });
  }
};