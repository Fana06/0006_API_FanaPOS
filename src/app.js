const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const { checkDatabaseConnection } = require('./config/db');
const openApiSpec = require('./docs/openapi');
const apiRoutes = require('./routes');

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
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
    version: '1.0.0',
    docs: '/api-docs',
  });
});

app.get('/api-docs.json', (req, res) => {
  res.status(200).json(openApiSpec);
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    explorer: true,
    customCssUrl: 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css',
    customJs: [
      'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js',
      'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js',
    ],
  })
);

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

app.use('/api', apiRoutes);

// 404 handler for unknown endpoints
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Centralized error handler (REQ-13)
app.use((err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan pada server';
  let errors = err.errors || null;

  // Handle malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Format JSON pada request tidak valid';
  }

  // Handle common PostgreSQL errors cleanly
  if (err.code === '23505') {
    statusCode = 409;
    message = 'Data duplikat melanggar batasan unik';
  } else if (err.code === '23503') {
    statusCode = 400;
    message = 'Referensi data terkait tidak valid atau masih digunakan';
  } else if (err.code === '22P02') {
    statusCode = 400;
    message = 'Format parameter atau nilai input tidak valid';
  }

  const response = {
    success: false,
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
});

module.exports = app;
