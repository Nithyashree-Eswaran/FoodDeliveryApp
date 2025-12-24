require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const { errorHandler, notFound } = require('./middlewares/errorMiddleware');
const connectDB = require('./config/db');
const logger = require('./utils/logger');

// Import routes
const authRoutes = require('./routes/authRoutes');
const orderRoutes = require('./routes/orderRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'API Gateway' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/restaurants', restaurantRoutes);

// Proxy configuration for Backend 2 (Python Service)
const pythonServiceUrl = process.env.PYTHON_SERVICE_URL || 'http://python-service:5001';

app.use(
  '/api/payments',
  createProxyMiddleware({
    target: pythonServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/payments': '/api/v1/payments',
    },
    onError: (err, req, res) => {
      logger.error(`Payment service error: ${err.message}`);
      res.status(503).json({
        success: false,
        message: 'Payment service is currently unavailable. Please try again later.',
      });
    },
  })
);

app.use(
  '/api/deliveries',
  createProxyMiddleware({
    target: pythonServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/deliveries': '/api/v1/deliveries',
    },
    onError: (err, req, res) => {
      logger.error(`Delivery service error: ${err.message}`);
      res.status(503).json({
        success: false,
        message: 'Delivery service is currently unavailable. Please try again later.',
      });
    },
  })
);

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});

module.exports = app;
