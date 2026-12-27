const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

/**
 * Centralized application environment configuration.
 */
const databaseUrl = process.env.POSTGRES_URL || process.env.DATABASE_URL || '';

const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv,
  databaseUrl,
  dbSsl:
    process.env.DB_SSL !== undefined
      ? process.env.DB_SSL === 'true'
      : nodeEnv === 'production' || databaseUrl.includes('supabase'),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
};

module.exports = env;
