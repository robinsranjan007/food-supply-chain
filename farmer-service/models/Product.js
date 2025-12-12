const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  farmer_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  name: {
    type: String,
    required: [true, 'Please provide product name'],
    trim: true,
    maxlength: [100, 'Product name cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Please provide product description'],
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  category: {
    type: String,
    required: [true, 'Please provide product category'],
    enum: ['Vegetables', 'Fruits', 'Grains', 'Dairy', 'Meat', 'Other']
  },
  price: {
    type: Number,
    required: [true, 'Please provide product price'],
    min: [0, 'Price cannot be negative']
  },
  unit: {
    type: String,
    required: [true, 'Please provide unit'],
    enum: ['kg', 'lbs', 'dozen', 'piece', 'liter', 'gallon']
  },
  quantity: {
    type: Number,
    required: [true, 'Please provide available quantity'],
    min: [0, 'Quantity cannot be negative']
  },
  image: {
    type: String,
    default: null
  },
  isAvailable: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Product', productSchema);