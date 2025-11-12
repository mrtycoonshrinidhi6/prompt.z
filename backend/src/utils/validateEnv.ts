/**
 * Environment variable validation
 */

import { logger } from './logger';

interface EnvConfig {
  NODE_ENV: string;
  BACKEND_PORT: string;
  FRONTEND_PORT: string;
  DATABASE_URL: string;
  REDIS_URL: string;
  JWT_SECRET: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  CORS_ORIGIN: string;
  MODEL_SERVICE_URL: string;
  UPLOAD_MAX_SIZE: string;
  STORAGE_PATH: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  FROM_EMAIL?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APPLE_CLIENT_ID?: string;
  APPLE_CLIENT_SECRET?: string;
}

const requiredEnvVars: (keyof EnvConfig)[] = [
  'NODE_ENV',
  'BACKEND_PORT',
  'DATABASE_URL',
  'REDIS_URL',
  'JWT_SECRET',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'CORS_ORIGIN',
  'MODEL_SERVICE_URL'
];

const optionalEnvVars: (keyof EnvConfig)[] = [
  'FRONTEND_PORT',
  'UPLOAD_MAX_SIZE',
  'STORAGE_PATH',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'FROM_EMAIL',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET'
];

export function validateEnv(): void {
  // Allow tests to run without full environment by skipping validation
  if (process.env.NODE_ENV === 'test' || process.env.SKIP_ENV_VALIDATION === 'true') {
    // Provide sensible defaults for required environment variables during tests
    process.env.BACKEND_PORT = process.env.BACKEND_PORT || '3001';
    process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'anon-key';
    process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';
    process.env.MODEL_SERVICE_URL = process.env.MODEL_SERVICE_URL || 'http://localhost:8000';
    process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
    return;
  }
  const missingVars: string[] = [];
  const invalidVars: string[] = [];

  // Check required environment variables
  for (const varName of requiredEnvVars) {
    if (!process.env[varName]) {
      missingVars.push(varName);
    }
  }

  // Check optional environment variables and validate format
  for (const varName of optionalEnvVars) {
    const value = process.env[varName];
    if (value) {
      // Validate specific formats
      switch (varName) {
        case 'BACKEND_PORT':
        case 'FRONTEND_PORT':
        case 'SMTP_PORT':
          if (!/^\d+$/.test(value)) {
            invalidVars.push(`${varName} must be a number`);
          }
          break;
        case 'UPLOAD_MAX_SIZE':
          if (!/^\d+$/.test(value)) {
            invalidVars.push(`${varName} must be a number`);
          }
          break;
        case 'FROM_EMAIL':
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            invalidVars.push(`${varName} must be a valid email address`);
          }
          break;
        case 'SUPABASE_URL':
          if (!value.startsWith('https://')) {
            invalidVars.push(`${varName} must be a valid HTTPS URL`);
          }
          break;
        case 'MODEL_SERVICE_URL':
          if (!value.startsWith('http')) {
            invalidVars.push(`${varName} must be a valid HTTP/HTTPS URL`);
          }
          break;
      }
    }
  }

  // Log errors and exit if validation fails
  if (missingVars.length > 0) {
    logger.error('Missing required environment variables:', missingVars);
    process.exit(1);
  }

  if (invalidVars.length > 0) {
    logger.error('Invalid environment variables:', invalidVars);
    process.exit(1);
  }

  // Set default values for optional variables
  if (!process.env.FRONTEND_PORT) {
    process.env.FRONTEND_PORT = '3000';
  }
  if (!process.env.UPLOAD_MAX_SIZE) {
    process.env.UPLOAD_MAX_SIZE = '10485760'; // 10MB
  }
  if (!process.env.STORAGE_PATH) {
    process.env.STORAGE_PATH = './uploads';
  }

  logger.info('Environment variables validated successfully');
}

export function getEnvConfig(): EnvConfig {
  return {
    NODE_ENV: process.env.NODE_ENV!,
    BACKEND_PORT: process.env.BACKEND_PORT!,
    FRONTEND_PORT: process.env.FRONTEND_PORT!,
    DATABASE_URL: process.env.DATABASE_URL!,
    REDIS_URL: process.env.REDIS_URL!,
    JWT_SECRET: process.env.JWT_SECRET!,
    SUPABASE_URL: process.env.SUPABASE_URL!,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY!,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY!,
    CORS_ORIGIN: process.env.CORS_ORIGIN!,
    MODEL_SERVICE_URL: process.env.MODEL_SERVICE_URL!,
    UPLOAD_MAX_SIZE: process.env.UPLOAD_MAX_SIZE!,
    STORAGE_PATH: process.env.STORAGE_PATH!,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    FROM_EMAIL: process.env.FROM_EMAIL,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID,
    APPLE_CLIENT_SECRET: process.env.APPLE_CLIENT_SECRET
  };
}
