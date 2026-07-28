// ============================================================================
// SUPABASE BACKEND SERVER - Local Testing Environment
// ============================================================================
// Minimal Express server for testing Supabase-backed routes locally
// Runs on PORT 5001 to avoid conflicts with MongoDB app on 5000
// Matches original server.js middleware configuration exactly
// ============================================================================

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') }); // Fallback to root .env

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const fs = require('fs');

// ============================================================================
// ENVIRONMENT VALIDATION
// ============================================================================

const requiredEnvVars = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'JWT_SECRET'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingVars.join(', '));
  console.error('Please ensure supabase-migration/.env file exists with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and JWT_SECRET');
  process.exit(1);
}

console.log('✅ Environment variables validated');
console.log('📦 Supabase URL:', process.env.SUPABASE_URL);

// ============================================================================
// IMPORT ROUTE MODULES (All 12 route files)
// ============================================================================

const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const usersRoutes = require('./routes/users');
const scoresRoutes = require('./routes/scores');
const resultsRoutes = require('./routes/results');
const messagesRoutes = require('./routes/messages');
const notificationsRoutes = require('./routes/notifications');
const journalRoutes = require('./routes/journal');
const feedbackRoutes = require('./routes/feedback');
const applicationsRoutes = require('./routes/applications');
const statisticsRoutes = require('./routes/statistics');
const collegeManagerRoutes = require('./routes/collegeManager');

// ============================================================================
// EXPRESS APP CONFIGURATION
// ============================================================================

const isProduction = process.env.NODE_ENV === 'production';
const app = express();

app.set('trust proxy', 1); // Trust proxy headers for accurate client IPs

// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

// Global request logger - logs EVERY incoming request before any middleware
app.use((req, res, next) => {
  console.log(`\n>>> INCOMING REQUEST: ${req.method} ${req.originalUrl}`);
  console.log(`>>> Origin: ${req.headers.origin || 'none'}`);
  console.log(`>>> Content-Type: ${req.headers['content-type'] || 'none'}`);
  console.log(`>>> Authorization: ${req.headers.authorization ? 'present' : 'missing'}`);
  next();
});

app.use(helmet()); // Add standard security headers
app.use(morgan(isProduction ? 'combined' : 'dev')); // HTTP request logging

// NOTE: Rate limiting intentionally REMOVED for development testing
// The original MongoDB server has NO rate limiting, and dashboard pages
// that poll notifications every 30 seconds would hit a global 100 req/15min
// limit very quickly, causing false "CORS error" reports (actually 429s without CORS headers)
// 
// If rate limiting is needed in production, apply ONLY to auth routes:
// const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
// app.use('/api/auth', authLimiter);

// ============================================================================
// CORS CONFIGURATION (Fixed to properly allow localhost:3000 and handle preflight)
// ============================================================================

const corsOptions = {
  origin: function (origin, callback) {
    // List all allowed frontend URLs that can make requests to this backend
    const allowedOrigins = [
      'http://localhost:3000',     // Vite default dev port
      'http://localhost:5173',     // Alternative Vite port
      'http://127.0.0.1:3000',     // Localhost IP variant
      'http://127.0.0.1:5173',     // Localhost IP variant
      process.env.CLIENT_URL,      // Development client URL from env
      process.env.CLIENT_URL_PROD  // Production client URL from env
    ].filter(Boolean); // Remove undefined values
    
    // Allow requests with no origin (server-to-server, Postman, etc.) or from allowed origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true); // Allow the request
    } else {
      console.warn('⚠️  CORS blocked request from origin:', origin);
      callback(null, false); // Block but don't throw error (changed from throwing Error)
    }
  },
  credentials: true, // Allow cookies and Authorization header
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'], // Allowed HTTP methods
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'], // Allowed headers
  exposedHeaders: ['Content-Range', 'X-Content-Range'], // Headers accessible to client
  optionsSuccessStatus: 200, // Success status for preflight
  preflightContinue: false, // Pass preflight response to next handler
  maxAge: 86400 // Cache preflight response for 24 hours
};

app.use(cors(corsOptions)); // Apply CORS to all routes
app.options('*', cors(corsOptions)); // Explicit preflight handling for all routes

// ============================================================================
// BODY PARSING MIDDLEWARE
// ============================================================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================================
// MOUNT ALL ROUTE HANDLERS (Exact same paths as original)
// ============================================================================

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/scores', scoresRoutes);
app.use('/api/results', resultsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/statistics', statisticsRoutes);
app.use('/api/college-manager', collegeManagerRoutes);

// ============================================================================
// STATIC FILE SERVING (Certificates and uploads)
// ============================================================================

// Serve uploads folder for internship letters and profile photos
const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', express.static(uploadsPath));

// Ensure certificates directory exists
const certificatesPath = path.join(uploadsPath, 'certificates');
if (!fs.existsSync(certificatesPath)) {
  fs.mkdirSync(certificatesPath, { recursive: true });
}

console.log('📁 Static files served from:', uploadsPath);

// ============================================================================
// HEALTH CHECK ENDPOINTS
// ============================================================================

app.get('/', (req, res) => {
  res.json({
    message: "Rori Hotel Supabase API is running",
    status: "ok",
    environment: isProduction ? "production" : "development",
    database: "Supabase Postgres",
    port: process.env.PORT || 5001
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    database: {
      type: 'Supabase Postgres',
      url: process.env.SUPABASE_URL ? 'Connected' : 'Not configured'
    },
    environment: isProduction ? 'production' : 'development',
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// ERROR HANDLING MIDDLEWARE
// ============================================================================

app.use((err, req, res, next) => {
  console.error('❌ Unhandled request error:', err.message);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(err.status || 500).json({
    message: isProduction ? 'Internal server error' : err.message,
    ...(isProduction ? {} : { stack: err.stack })
  });
});

// ============================================================================
// START SERVER
// ============================================================================

const port = process.env.PORT || 5001;

const server = app.listen(port, "0.0.0.0", () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                      ║');
  console.log('║          🚀 SUPABASE BACKEND SERVER STARTED SUCCESSFULLY            ║');
  console.log('║                                                                      ║');
  console.log('╚══════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`📍 Server running on:        http://localhost:${port}`);
  console.log(`🌍 Mode:                     ${isProduction ? 'production' : 'development'}`);
  console.log(`🗄️  Database:                 Supabase Postgres`);
  console.log(`🔐 Supabase URL:             ${process.env.SUPABASE_URL}`);
  console.log('');
  console.log('📡 Available endpoints:');
  console.log('   GET  /                    - Server status');
  console.log('   GET  /health              - Health check');
  console.log('   POST /api/auth/register   - Register new user');
  console.log('   POST /api/auth/login      - Login user');
  console.log('   GET  /api/students        - Get students (protected)');
  console.log('   GET  /api/users           - Get users (HR only)');
  console.log('   POST /api/scores          - Submit supervisor score');
  console.log('   GET  /api/college-manager - College manager endpoints');
  console.log('   ... and 7 more route modules');
  console.log('');
  console.log('✨ Ready to accept connections!');
  console.log('');
});

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

const shutdown = async (signal) => {
  console.log('');
  console.log(`${signal} received. Closing HTTP server...`);
  server.close(() => {
    console.log('✅ HTTP server closed');
    console.log('👋 Server shutdown complete');
    process.exit(0);
  });
  
  // Force close after 10 seconds
  setTimeout(() => {
    console.error('❌ Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ============================================================================
// UNHANDLED REJECTION HANDLING
// ============================================================================

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
  console.error('Promise:', promise);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});
