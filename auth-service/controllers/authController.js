const User = require('../models/User');
const { generateToken } = require('../../shared/utils/jwt');

// @desc    Register a new user
// @route   POST /register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, phone, address } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).render('register', {
        error: 'User with this email already exists',
        formData: { name, email, role, phone, address }
      });
    }

    // Validate role
    if (!['restaurant', 'distributor', 'farmer'].includes(role)) {
      return res.status(400).render('register', {
        error: 'Invalid role selected',
        formData: { name, email, role, phone, address }
      });
    }

    // 🔥 NEW: Prevent creating distributors (only allowed via seed script)
    if (role === 'distributor') {
      return res.status(403).render('register', {
        error: '⚠️ Distributor accounts cannot be created via registration. Please contact the system administrator.',
        formData: { name, email, phone, address }
      });
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role,
      phone,
      address
    });

    // Redirect to login with success message
    res.redirect('/login?registered=true');

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).render('register', {
      error: 'Error creating account. Please try again.',
      formData: req.body
    });
  }
};
// @desc    Login user
// @route   POST /login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if email and password provided
    if (!email || !password) {
      return res.status(400).render('login', {
        error: 'Please provide email and password',
        email
      });
    }

    // Find user and include password
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).render('login', {
        error: 'Invalid email or password',
        email
      });
    }

    // Check if password matches
    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).render('login', {
        error: 'Invalid email or password',
        email
      });
    }

    // Generate token
    const token = generateToken(user);

    // Set token in cookie
    res.cookie('token', token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      secure: process.env.NODE_ENV === 'production'
    });

    // Redirect based on role
    let redirectUrl;
    switch (user.role) {
      case 'restaurant':
        redirectUrl = process.env.RESTAURANT_SERVICE_URL + '/dashboard';
        break;
      case 'distributor':
        redirectUrl = process.env.DISTRIBUTOR_SERVICE_URL + '/dashboard';
        break;
      case 'farmer':
        redirectUrl = process.env.FARMER_SERVICE_URL + '/dashboard';
        break;
      default:
        redirectUrl = '/login';
    }

    res.redirect(redirectUrl);

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).render('login', {
      error: 'Error logging in. Please try again.',
      email: req.body.email
    });
  }
};

// @desc    Logout user
// @route   GET /logout
// @access  Private
exports.logout = (req, res) => {
  res.cookie('token', '', {
    httpOnly: true,
    expires: new Date(0)
  });
  res.redirect('/login');
};

// @desc    Get current user
// @route   GET /api/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.user_id).select('-password');
    
    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user data'
    });
  }
};