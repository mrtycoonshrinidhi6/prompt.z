/**
 * Redis connection and utilities
 */

import Redis from 'ioredis';
import { logger } from './logger';
import { getEnvConfig } from './validateEnv';

const env = getEnvConfig();

let redisClient: Redis;

export async function connectRedis(): Promise<void> {
  try {
    // Pass URL only; avoid options not recognized by current ioredis types
    redisClient = new Redis(env.REDIS_URL);

    redisClient.on('connect', () => {
      logger.info('Redis connected successfully');
    });

    redisClient.on('error', (error) => {
      logger.error('Redis connection error', { error });
    });

    // Test connection
    await redisClient.ping();
    
  } catch (error) {
    logger.error('Redis connection failed', { error });
    throw error;
  }
}

export function getRedisClient(): Redis {
  if (!redisClient) {
    throw new Error('Redis client not initialized');
  }
  return redisClient;
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    logger.info('Redis disconnected');
  }
}
