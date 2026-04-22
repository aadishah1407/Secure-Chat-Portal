import jwt from 'jsonwebtoken';

// Authentication middleware to verify JWT token
export const authenticate = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    req.userId = decoded.id;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Authorization middleware for role-based access
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};

// Middleware to check if user owns the resource
export const checkResourceOwnership = async (req, res, next) => {
  try {
    const userId = req.userId;
    const resourceUserId = req.body.userId || req.params.userId;

    if (userId !== resourceUserId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to access this resource' });
    }

    next();
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
};
