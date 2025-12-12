const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  order_id: {
    type: String,
    required: true,
    unique: true
  },
  distributor_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  
  // If order is FROM restaurant TO distributor
  restaurant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  restaurant_name: {
    type: String,
    default: null
  },
  restaurant_email: {
    type: String,
    default: null
  },
  
  // If order is FROM distributor TO farmer
  farmer_id: {
    type:  String,
    default: null
  },
  farmer_name: {
    type: String,
    default: null
  },
  farmer_email: {
    type: String,
    default: null
  },
  
  order_type: {
    type: String,
    enum: ['from_restaurant', 'to_farmer'],
    required: true
  },
  
  products: [{
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    product_name: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    price: {
      type: Number,
      required: true
    },
    unit: {
      type: String,
      required: true
    },
    farmer_name: {
      type: String,
      default: null
    },
    farmer_id: {
      type: String,
      default: null
    }
  }],
  
  total_amount: {
    type: Number,
    required: true
  },
  
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  
  delivery_address: {
    type: String,
    required: true
  },
  
  notes: {
    type: String,
    default: null
  },

  // 🔥 NEW: Linking fields
  linked_restaurant_order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DistributorOrder',
    default: null
  },
  
  linked_farmer_orders: [{
    type: String
  }]
  
}, {
  timestamps: true
});

module.exports = mongoose.model('DistributorOrder', orderSchema);