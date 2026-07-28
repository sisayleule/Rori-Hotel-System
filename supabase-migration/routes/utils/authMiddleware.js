// ============================================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================================
// JWT token verification and role-based access control
// Maintains exact same behavior as MongoDB implementation
// ============================================================================

const jwt = require('jsonwebtoken');

/**
 * Protect middleware - Verifies JWT token and attaches user info to request
 * Identical to rori-hotel/server/middleware/authMiddleware.js protect function
 * 
 * @param {object} req - Express request object
 * @param {object} res - Express response object
 * @param {function} next - Express next middleware function
 */
const protect = (req, res, next) => {
  console.log(`[protect] Checking auth for ${req.method} ${req.originalUrl}`);
  try {
    // Extract token from Authorization header (format: "Bearer <token>")
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('[protect] No auth header or invalid format');
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    // Get token after "Bearer "
    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    // Verify token with JWT_SECRET
    const JWT_SECRET = process.env.JWT_SECRET;
    
    if (!JWT_SECRET) {
      console.error('JWT_SECRET environment variable is not set');
      return res.status(500).json({ message: 'Server configuration error' });
    }

    // Decode and verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Attach user info to request object (same format as MongoDB middleware)
    // Support both `id` and `userId` for compatibility
    req.user = {
      id: decoded.userId,        // Primary format
      userId: decoded.userId,    // Alias for consistency
      role: decoded.role
    };

    // Log authenticated request (only in development)
    if (process.env.NODE_ENV !== 'production') {
      console.log(`Authenticated request: userId=${decoded.userId}, role=${decoded.role}`);
    }

    next();

  } catch (error) {
    // Handle specific JWT errors
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Not authorized, invalid token' });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Not authorized, token expired' });
    }

    // Generic error
    console.error('Auth middleware error:', error);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

/**
 * Role-based access control middleware factory
 * Identical to rori-hotel/server/middleware/authMiddleware.js requireRole function
 * 
 * @param {...string} allowedRoles - One or more role strings that are allowed
 * @returns {function} - Express middleware function
 * 
 * @example
 * router.get('/hr-only', protect, requireRole('hr'), (req, res) => { ... });
 * router.get('/supervisors', protect, requireRole('supervisor_fo', 'supervisor_hk'), (req, res) => { ... });
 */
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      // Ensure protect middleware ran first
      if (!req.user || !req.user.role) {
        return res.status(401).json({ message: 'Not authorized, user role not found' });
      }

      // Check if user's role is in the allowed roles list
      if (!allowedRoles.includes(req.user.role)) {
        // Log unauthorized access attempt (only in development)
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            `[requireRole] Access DENIED: userId=${req.user.userId}, role=${req.user.role}, ` +
            `required=${allowedRoles.join(' or ')}, path=${req.originalUrl}`
          );
        }

        return res.status(403).json({ 
          message: 'Access denied: insufficient permissions' 
        });
      }

      // Log successful authorization (only in development)
      if (process.env.NODE_ENV !== 'production') {
        console.log(
          `[requireRole] Access GRANTED: userId=${req.user.userId}, role=${req.user.role}, ` +
          `path=${req.originalUrl}`
        );
      }

      // Role is authorized - proceed to next middleware
      next();

    } catch (error) {
      console.error('Role check middleware error:', error);
      return res.status(500).json({ message: 'Server error during authorization' });
    }
  };
};

/**
 * Helper function to get required environment variable
 * Throws error if variable is not set (same as MongoDB utils/env.js)
 * 
 * @param {string} key - Environment variable name
 * @returns {string} - Environment variable value
 */
const getRequiredEnv = (key) => {
  const value = process.env[key];
  
  if (!value) {
    throw new Error(`Required environment variable ${key} is not set`);
  }
  
  return value;
};

// Export middleware functions
module.exports = {
  protect,
  requireRole,
  getRequiredEnv
};
