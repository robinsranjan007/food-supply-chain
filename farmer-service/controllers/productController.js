const Product = require('../models/Product');
 
 const User = require('../models/User'); 

// @desc    Get all products for farmer
// @route   GET /products
// @access  Private (Farmer only)
exports.getProducts = async (req, res) => {
  try {
    const farmer_id = req.user.user_id;
    const products = await Product.find({ farmer_id }).sort({ createdAt: -1 });

    res.render('manage-products', {
      user: req.user,
      products,
      success: req.query.success,
      error: req.query.error
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).send('Error loading products');
  }
};

// @desc    Show add product form
// @route   GET /products/add
// @access  Private (Farmer only)
exports.getAddProductForm = (req, res) => {
  res.render('add-product', {
    user: req.user,
    error: null,
    formData: {}
  });
};

// @desc    Add new product
// @route   POST /products/add
// @access  Private (Farmer only)
exports.addProduct = async (req, res) => {
  try {
    const { name, description, category, price, unit, quantity } = req.body;
    const farmer_id = req.user.user_id;

    // Validate required fields
    if (!name || !description || !category || !price || !unit || !quantity) {
      return res.render('add-product', {
        user: req.user,
        error: 'All fields are required',
        formData: req.body
      });
    }

    // Create product
    await Product.create({
      farmer_id,
      name,
      description,
      category,
      price: parseFloat(price),
      unit,
      quantity: parseInt(quantity),
      isAvailable: true
    });

    res.redirect('/products?success=Product added successfully');
  } catch (error) {
    console.error('Add product error:', error);
    res.render('add-product', {
      user: req.user,
      error: 'Error adding product. Please try again.',
      formData: req.body
    });
  }
};

// @desc    Show edit product form
// @route   GET /products/edit/:id
// @access  Private (Farmer only)
exports.getEditProductForm = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      farmer_id: req.user.user_id
    });

    if (!product) {
      return res.redirect('/products?error=Product not found');
    }

    res.render('edit-product', {
      user: req.user,
      product,
      error: null
    });
  } catch (error) {
    console.error('Get edit form error:', error);
    res.redirect('/products?error=Error loading product');
  }
};

// @desc    Update product
// @route   POST /products/edit/:id
// @access  Private (Farmer only)
exports.updateProduct = async (req, res) => {
  try {
    const { name, description, category, price, unit, quantity, isAvailable } = req.body;

    const product = await Product.findOne({
      _id: req.params.id,
      farmer_id: req.user.user_id
    });

    if (!product) {
      return res.redirect('/products?error=Product not found');
    }

    // Update product
    product.name = name;
    product.description = description;
    product.category = category;
    product.price = parseFloat(price);
    product.unit = unit;
    product.quantity = parseInt(quantity);
    product.isAvailable = isAvailable === 'true';

    await product.save();

    res.redirect('/products?success=Product updated successfully');
  } catch (error) {
    console.error('Update product error:', error);
    res.redirect('/products?error=Error updating product');
  }
};

// @desc    Delete product
// @route   POST /products/delete/:id
// @access  Private (Farmer only)
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findOneAndDelete({
      _id: req.params.id,
      farmer_id: req.user.user_id
    });

    if (!product) {
      return res.redirect('/products?error=Product not found');
    }

    res.redirect('/products?success=Product deleted successfully');
  } catch (error) {
    console.error('Delete product error:', error);
    res.redirect('/products?error=Error deleting product');
  }
};

// @desc    Get all products (API endpoint for other services)
// @route   GET /api/products
// @access  Public
// @desc    Get all products (API endpoint for other services)
// @route   GET /api/products
// @access  Public
exports.getAllProductsAPI = async (req, res) => {
  try {
    // 🔥 FIX: Select ALL fields including isAvailable
    const products = await Product.find({ 
      isAvailable: true,  // Only get available products
      quantity: { $gt: 0 }  // Only products with quantity > 0
    })
      .select('name description category price unit quantity isAvailable farmer_id createdAt')
      .populate('farmer_id', 'name email phone');

    res.json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    console.error('Get products API error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching products'
    });
  }
};

// @desc    Get product by ID (API endpoint)
// @route   GET /api/products/:id
// @access  Public
exports.getProductByIdAPI = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('farmer_id', 'name email phone address');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error('Get product by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product'
    });
  }
};