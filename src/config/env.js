const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

/**
 * Centralized application environment configuration.
 */
const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv,
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DB_SSL !== undefined ? process.env.DB_SSL === 'true' : nodeEnv === 'production',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
};

module.exports = env;
