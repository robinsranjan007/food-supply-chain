const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticate, isFarmer } = require('../middleware/authMiddleware');

// Web routes (with authentication)
router.get('/products', authenticate, isFarmer, productController.getProducts);
router.get('/products/add', authenticate, isFarmer, productController.getAddProductForm);
router.post('/products/add', authenticate, isFarmer, productController.addProduct);
router.get('/products/edit/:id', authenticate, isFarmer, productController.getEditProductForm);
router.post('/products/edit/:id', authenticate, isFarmer, productController.updateProduct);
router.post('/products/delete/:id', authenticate, isFarmer, productController.deleteProduct);

// API routes (for other services)
router.get('/api/products', productController.getAllProductsAPI);
router.get('/api/products/:id', productController.getProductByIdAPI);

module.exports = router;