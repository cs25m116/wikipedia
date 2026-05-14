import Redis from 'ioredis';
import { env } from './environment';
import { logger } from '../utils/logger';

export const redisClient = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redisClient.on('connect', () => logger.info('✅ Redis connected'));
redisClient.on('error', (err) => logger.error('Redis error', { err }));

export const connectRedis = async (): Promise<void> => {
  await redisClient.connect();
};
