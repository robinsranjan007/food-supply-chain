const { verifyToken } = require('../../shared/utils/jwt');

// Middleware to verify JWT token
const authenticate = (req, res, next) => {
  try {
    // Get token from cookie or header
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.redirect('http://localhost:5000/login');
    }

    // Verify token
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.redirect('http://localhost:5000/login');
    }

    // Attach user info to request
    req.user = decoded;
    next();
  } catch (error) {
    return res.redirect('http://localhost:5000/login');
  }
};

// Middleware to check if user is farmer
const isFarmer = (req, res, next) => {
  if (req.user.role !== 'farmer') {
    return res.status(403).send('Access denied. Farmers only.');
  }
  next();
};

module.exports = {
  authenticate,
  isFarmer
};