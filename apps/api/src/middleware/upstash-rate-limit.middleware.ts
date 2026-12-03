import type { NextFunction, Request, Response } from 'express';
import { getApiRateLimiter, hasUpstashConfig } from '../lib/redis';

let rateLimitUnavailableLogged = false;
const memoryRateWindowMs = 60_000;
const memoryRateMax = 30;
const memoryRateStore = new Map<string, { count: number; resetAt: number }>();

function checkMemoryRateLimit(identifier: string) {
  const now = Date.now();
  const entry = memoryRateStore.get(identifier);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + memoryRateWindowMs;
    memoryRateStore.set(identifier, { count: 1, resetAt });
    return { success: true, remaining: memoryRateMax - 1, reset: resetAt };
  }
  entry.count += 1;
  if (entry.count > memoryRateMax) {
    return { success: false, remaining: 0, reset: entry.resetAt };
  }
  return { success: true, remaining: memoryRateMax - entry.count, reset: entry.resetAt };
}

export async function upstashWriteRateLimit(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const identifier = request.ip || request.socket.remoteAddress || 'unknown';
  const limiter = getApiRateLimiter();
  if (!limiter) {
    const { success, remaining, reset } = checkMemoryRateLimit(identifier);
    response.setHeader('RateLimit-Remaining', remaining);
    response.setHeader('RateLimit-Reset', Math.ceil(reset / 1000));
    if (!success) {
      response.setHeader('Retry-After', Math.max(1, Math.ceil((reset - Date.now()) / 1000)));
      response.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }
    next();
    return;
  }

  try {
    const { success, remaining, reset } = await limiter.limit(identifier);
    response.setHeader('RateLimit-Remaining', remaining);
    response.setHeader('RateLimit-Reset', Math.ceil(reset / 1000));
    if (!success) {
      response.setHeader('Retry-After', Math.max(1, Math.ceil((reset - Date.now()) / 1000)));
      response.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }
    next();
  } catch {
    if (!rateLimitUnavailableLogged) {
      rateLimitUnavailableLogged = true;
      console.error('Upstash rate limiting is unavailable; falling back to in-memory rate limiting.');
    }
    if (hasUpstashConfig()) {
      const { success, remaining, reset } = checkMemoryRateLimit(identifier);
      if (!success) {
        response.setHeader('Retry-After', Math.max(1, Math.ceil((reset - Date.now()) / 1000)));
        response.status(429).json({ error: 'RATE_LIMITED' });
        return;
      }
      response.setHeader('RateLimit-Remaining', remaining);
    }
    next();
  }
}
