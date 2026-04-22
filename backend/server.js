import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import fileUpload from 'express-fileupload';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import routes
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import adminRoutes from './routes/admin.js';
import userRoutes from './routes/user.js';

// Import middleware
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';

const app = express();

// Trust proxy (e.g., CRA dev server / reverse proxy) so IP-based middlewares work
// This fixes express-rate-limit throwing ERR_ERL_UNEXPECTED_X_FORWARDED_FOR
(() => {
  const envTrust = process.env.TRUST_PROXY;
  let trustProxy = 1; // default to first proxy which suits local dev setups
  if (envTrust !== undefined) {
    if (envTrust === 'true') trustProxy = true;
    else if (envTrust === 'false') trustProxy = false;
    else if (!Number.isNaN(Number(envTrust))) trustProxy = Number(envTrust);
    else trustProxy = envTrust; // e.g., 'loopback', 'linklocal', 'uniquelocal', subnet
  }
  app.set('trust proxy', trustProxy);
})();

// ============================================
// SECURITY MIDDLEWARE
// ============================================

// Helmet helps secure Express apps by setting various HTTP headers
app.use(helmet());

// Custom security headers
app.use(securityHeaders);

// Rate limiting to prevent brute force attacks
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // increased to allow chat polling (every 2s)
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100, // allows enough attempts for demo/testing
  skipSuccessfulRequests: true,
  message: 'Too many login attempts, please try again later.',
});

app.use(limiter);

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Body parser middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// File upload middleware
app.use(fileUpload({
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  abortOnLimit: true,
  useTempFiles: false,
}));

// ============================================
// SERVE FRONTEND (REACT BUILD)
// ============================================

// Serve static files from React build
const frontendBuildPath = path.join(__dirname, '../frontend/build');
app.use(express.static(frontendBuildPath));

// Serve React app for all routes (SPA fallback)
app.get('*', (req, res) => {
  // Don't interfere with API routes
  if (req.path.startsWith('/api/')) {
    return;
  }
  res.sendFile(path.join(frontendBuildPath, 'index.html'));
});

// ============================================
// DATABASE CONNECTION
// ============================================

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/secure-campus-portal', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.warn(`\n⚠️  WARNING: MongoDB Connection Failed: ${error.message}`);
    console.warn(`   The backend is running but database features won't work until MongoDB is installed.`);
    console.warn(`   To install MongoDB, see: INSTALL_MONGODB.txt\n`);
  }
};

connectDB();

// ============================================
// ROUTES
// ============================================

// Root route - shows API status
app.get('/', (req, res) => {
  res.json({
    message: '🏫 Secure Campus Portal API',
    version: '1.0.0',
    status: '✅ Running',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      users: '/api/users',
      chat: '/api/chat',
      admin: '/api/admin'
    },
    frontend: 'http://localhost:3000'
  });
});

// Public routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'Server is running' });
});

// Authentication routes (with stricter rate limiting)
app.use('/api/auth', authLimiter, authRoutes);

// Protected routes
app.use('/api/users', userRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/admin', adminRoutes);

// ============================================
// ERROR HANDLING
// ============================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handling middleware (should be last)
app.use(errorHandler);

// ============================================
// SERVER STARTUP
// ============================================

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

export default app;
