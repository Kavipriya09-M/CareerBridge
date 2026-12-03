// middleware/auth.js - JWT authentication middleware
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes - ensure token present and valid
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.status(401).json({ message: 'Not authorized, token missing' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-passwordHash');
    next();
  } catch (err) {
    console.error(err);
    res.status(401).json({ message: 'Not authorized, token invalid' });
  }
};

// Role based access
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient role' });
    }
    next();
  };
};

// Export protect as default auth middleware
const auth = protect;
module.exports = auth;
module.exports.protect = protect;
module.exports.authorize = authorize;
module.exports.auth = auth;
