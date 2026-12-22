const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { checkDatabaseConnection } = require('./config/db');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin === '*' ? '*' : env.corsOrigin.split(',').map((o) => o.trim()),
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'FanaPOS REST API is running',
    version: '0.1.0',
  });
});

app.get('/api/health', async (req, res) => {
  const dbStatus = await checkDatabaseConnection();

  res.status(200).json({
    success: true,
    message: 'Service health status',
    data: {
      status: 'ok',
      environment: env.nodeEnv,
      database: dbStatus,
      timestamp: new Date().toISOString(),
    },
  });
});

// 404 handler for unknown endpoints
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Centralized error handler (REQ-13)
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const response = {
    success: false,
    message: err.message || 'Terjadi kesalahan pada server',
  };

  if (env.nodeEnv === 'development' && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
});

module.exports = app;
