import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
const redisConfigured = Boolean(redisUrl && redisToken);

let redisClient: Redis | undefined;
let apiLimiter: Ratelimit | undefined;
const lastHeartbeatWrite = new Map<string, number>();
const lastGeoWrite = new Map<string, number>();
let lastHealthCheck: { at: number; healthy: boolean } | undefined;
let pendingHealthCheck: Promise<boolean> | undefined;

export function hasUpstashConfig() {
  return redisConfigured;
}

export function getRedis(): Redis | null {
  if (!redisConfigured) return null;
  redisClient ??= Redis.fromEnv();
  return redisClient;
}

export function getApiRateLimiter(): Ratelimit | null {
  const redis = getRedis();
  if (!redis) return null;

  apiLimiter ??= new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(30, '60 s'),
    analytics: false,
    prefix: 'portex:ratelimit:write',
  });
  return apiLimiter;
}

export async function setDriverOnline(driverId: string) {
  const redis = getRedis();
  if (!redis) return false;
  await redis.set(`portex:driver:heartbeat:${driverId}`, Date.now(), { ex: 180 });
  return true;
}

export async function setDriverOffline(driverId: string) {
  const redis = getRedis();
  if (!redis) return false;
  await Promise.all([
    redis.del(`portex:driver:heartbeat:${driverId}`),
    redis.zrem('portex:drivers:geo', driverId),
  ]);
  lastHeartbeatWrite.delete(driverId);
  lastGeoWrite.delete(driverId);
  return true;
}

export async function updateDriverLocation(
  driverId: string,
  latitude: number,
  longitude: number,
) {
  const redis = getRedis();
  if (!redis) return false;

  const pipeline = redis.pipeline();
  const now = Date.now();
  let queuedCommand = false;
  if (now - (lastGeoWrite.get(driverId) ?? 0) >= 60_000) {
    pipeline.geoadd('portex:drivers:geo', { member: driverId, longitude, latitude });
    lastGeoWrite.set(driverId, now);
    queuedCommand = true;
  }
  if (now - (lastHeartbeatWrite.get(driverId) ?? 0) >= 120_000) {
    pipeline.set(`portex:driver:heartbeat:${driverId}`, now, { ex: 180 });
    lastHeartbeatWrite.set(driverId, now);
    queuedCommand = true;
  }
  if (!queuedCommand) return true;
  await pipeline.exec();
  return true;
}

export async function pingRedis() {
  const redis = getRedis();
  if (!redis) return false;
  const now = Date.now();
  if (lastHealthCheck && now - lastHealthCheck.at < 60_000) {
    return lastHealthCheck.healthy;
  }
  if (pendingHealthCheck) return pendingHealthCheck;

  pendingHealthCheck = redis.ping()
    .then((result) => {
      const healthy = result === 'PONG';
      lastHealthCheck = { at: Date.now(), healthy };
      return healthy;
    })
    .catch(() => {
      lastHealthCheck = { at: Date.now(), healthy: false };
      throw new Error('Upstash health check failed');
    })
    .finally(() => {
      pendingHealthCheck = undefined;
    });
  return pendingHealthCheck;
}
