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
// @access  Public
exports.createOrderAPI = async (req, res) => {
  try {
    console.log('═══════════════════════════════════════');
    console.log('📥 RECEIVED ORDER FROM DISTRIBUTOR');
    console.log('═══════════════════════════════════════');
    
    const { 
      farmer_id, 
      distributor_id, 
      distributor_name, 
      distributor_email, 
      products, 
      delivery_address, 
      notes
    } = req.body;

    console.log('Products ordered:', products.length);

    // Calculate total amount
    let total_amount = 0;
    products.forEach(item => {
      total_amount += item.price * item.quantity;
    });

    console.log('💰 Total amount:', total_amount);

    // Generate order ID
    const order_id = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // 🔥 REMOVED: Auto inventory deduction
    // Inventory will be deducted when farmer confirms order

    // Create order
    const Order = require('../models/Order');
    const order = await Order.create({
      order_id,
      farmer_id,
      distributor_id,
      distributor_name: distributor_name || 'Central Distributor',
      distributor_email: distributor_email || null,
      products,
      total_amount,
      delivery_address: delivery_address || 'Central Warehouse',
      notes: notes || null,
      status: 'pending'
    });

    console.log('✅ Order created:', order_id);
    console.log('⚠️  Inventory will be deducted when farmer confirms order');
    console.log('═══════════════════════════════════════');

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: order
    });

  } catch (error) {
    console.error('═══════════════════════════════════════');
    console.error('❌ CREATE ORDER API ERROR');
    console.error('Error message:', error.message);
    console.error('═══════════════════════════════════════');
    
    res.status(500).json({
      success: false,
      message: 'Error creating order',
      error: error.message
    });
  }
};

 
// @desc    Confirm order (farmer confirms and inventory is deducted)
// @route   POST /orders/:id/confirm
// @access  Private (Farmer only)
exports.confirmFarmerOrder = async (req, res) => {
  try {
    const farmer_id = req.user.user_id;
    const order_id = req.params.id;

    console.log('═══════════════════════════════════════');
    console.log('🔔 FARMER CONFIRMING ORDER');
    console.log('Order ID:', order_id);
    console.log('═══════════════════════════════════════');

    const Order = require('../models/Order');
    const order = await Order.findOne({
      _id: order_id,
      farmer_id
    });

    if (!order) {
      return res.redirect('/orders?error=Order not found');
    }

    if (order.status !== 'pending') {
      return res.redirect('/orders?error=Order already processed');
    }

    // 🔥 Deduct inventory
    console.log('📦 DEDUCTING INVENTORY');
    
    const Product = require('../models/Product');
    
    for (const item of order.products) {
      try {
        const product = await Product.findById(item.product_id);
        
        if (!product) {
          console.error('❌ Product not found:', item.product_id);
          continue;
        }

        const oldQuantity = product.quantity;
        
        // Check if enough inventory
        if (product.quantity < item.quantity) {
          console.warn('⚠️ Insufficient inventory for:', product.name);
          console.warn('   Available:', product.quantity, '- Requested:', item.quantity);
          return res.redirect('/orders?error=Insufficient inventory for ' + product.name);
        }

        // Deduct inventory
        product.quantity -= item.quantity;
        
        // If quantity becomes 0 or negative, mark as unavailable
        if (product.quantity <= 0) {
          product.isAvailable = false;
          product.quantity = 0;
        }

        await product.save();

        console.log('✅', product.name);
        console.log('   Before:', oldQuantity, product.unit);
        console.log('   Ordered:', item.quantity, product.unit);
        console.log('   After:', product.quantity, product.unit);
        
      } catch (inventoryError) {
        console.error('❌ Error updating inventory:', inventoryError.message);
        return res.redirect('/orders?error=Error updating inventory');
      }
    }

    // Update order status
    order.status = 'confirmed';
    await order.save();

    console.log('✅ Order confirmed and inventory deducted');

 // 🔥 Notify distributor that order was confirmed
try {
  const axios = require('axios');
  const distributorUrl = process.env.DISTRIBUTOR_SERVICE_URL || 'http://localhost:3000';
  
  console.log('🚀 Notifying distributor about confirmation...');
  console.log('   Farmer ID:', farmer_id);
  console.log('   Distributor ID:', order.distributor_id);

  await axios.post(`${distributorUrl}/api/orders/farmer-confirmed`, {
    farmer_id: farmer_id.toString(),                 // 🔥 Send farmer_id
    distributor_id: order.distributor_id.toString()  // 🔥 Send distributor_id
  }, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 5000
  });

  console.log('✅ Distributor notified successfully');

} catch (apiError) {
  console.error('❌ Error notifying distributor:', apiError.message);
  if (apiError.response) {
    console.error('   Response:', apiError.response.data);
  }
  // Continue anyway - order is confirmed locally
}


    console.log('═══════════════════════════════════════');

    res.redirect('/orders?success=Order confirmed and inventory updated');

  } catch (error) {
    console.error('❌ Confirm order error:', error);
    res.redirect('/orders?error=Error confirming order');
  }
};