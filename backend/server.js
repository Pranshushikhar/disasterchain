const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Load environment variables
dotenv.config();

// Disable command buffering so Mongoose operations fail fast or succeed immediately
mongoose.set('bufferCommands', false);

const connectDB = require('./config/db');
const { generalLimiter } = require('./middleware/rateLimiter');

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('[SECURITY WARNING] JWT_SECRET is not set in production environment.');
}

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Security Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);

// CORS configuration (supports production Vercel frontend, preview domains, and local dev)
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5000',
  'https://disasterchain.pages.dev',
  'https://disasterchain.vercel.app',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (native mobile apps, Capacitor, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.pages.dev') ||
        origin.endsWith('.vercel.app') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        origin.startsWith('capacitor://') ||
        origin.startsWith('ionic://') ||
        process.env.NODE_ENV !== 'production'
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by DisasterChain CORS policy'));
    },
    credentials: true,
  })
);
app.options('*', cors());

app.use(express.json({ limit: '2mb' }));
app.use('/api', generalLimiter);

// Health Check API
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    project: 'DisasterChain',
    tagline: 'Respond Faster. Recover Smarter. Track Transparently.',
    version: '1.2.1-weather-gpt-intent-priority',
    supportedRoles: ['citizen', 'volunteer', 'ngo', 'responder', 'admin'],
    database: mongoose.connection.readyState === 1 ? 'MongoDB Atlas Connected' : 'In-Memory Mode',
    dbHost: mongoose.connection.host || 'N/A',
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/sos', require('./routes/sosRoutes'));
app.use('/api/shelters', require('./routes/shelterRoutes'));
app.use('/api/affected-areas', require('./routes/affectedAreaRoutes'));
app.use('/api/alerts', require('./routes/alertRoutes'));
app.use('/api/incidents', require('./routes/incidentRoutes'));
app.use('/api/resources', require('./routes/resourceRoutes'));
app.use('/api/donations', require('./routes/donationRoutes'));
app.use('/api/distributions', require('./routes/distributionRoutes'));
app.use('/api/preparedness', require('./routes/preparednessRoutes'));
app.use('/api/blockchain', require('./routes/blockchainRoutes'));
app.use('/api/intelligence', require('./routes/crisisIntelligenceRoutes'));
app.use('/api/ai', require('./routes/aiAssistantRoutes'));
app.use('/api/academy', require('./routes/academyRoutes'));
app.use('/api/weather', require('./routes/weatherRoutes'));
app.use('/api/weather-gpt', require('./routes/weatherGPTRoutes'));
app.use('/api/seed', require('./routes/seedRoutes'));

// 404 Route Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route ${req.originalUrl} not found on DisasterChain server.`,
  });
});

// Global Error Handler (avoid exposing internal stack/DB traces in production)
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.stack || err.message);
  if (err.message && err.message.includes('CORS policy')) {
    return res.status(403).json({ success: false, message: err.message });
  }
  const statusCode = err.status || 500;
  res.status(statusCode).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production' && statusCode >= 500
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error',
  });
});

async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚨 DisasterChain Server running on port ${PORT}`);
    console.log(`🌐 API Endpoint: http://localhost:${PORT}/api/health`);
    console.log(`🌱 Database Seeder: http://localhost:${PORT}/api/seed`);
    console.log(`====================================================`);
  });
}

startServer();
