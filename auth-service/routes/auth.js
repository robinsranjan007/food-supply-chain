const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../../shared/middleware/authMiddleware');

// Render Pages
router.get('/register', (req, res) => {
  res.render('register', { error: null, formData: {} });
});

router.get('/login', (req, res) => {
  const registered = req.query.registered === 'true';
  res.render('login', { 
    error: null, 
    email: '',
    success: registered ? 'Registration successful! Please login.' : null
  });
});

// API Routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/logout', authController.logout);
router.get('/api/me', authenticate, authController.getMe);

module.exports = router;