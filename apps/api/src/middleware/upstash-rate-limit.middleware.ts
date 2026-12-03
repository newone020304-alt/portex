import type { NextFunction, Request, Response } from 'express';
import { getApiRateLimiter, hasUpstashConfig } from '../lib/redis';

let rateLimitUnavailableLogged = false;

export async function upstashWriteRateLimit(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const limiter = getApiRateLimiter();
  if (!limiter) {
    if (process.env.NODE_ENV === 'production') {
      response.status(503).json({ error: 'RATE_LIMITER_UNAVAILABLE' });
      return;
    }
    next();
    return;
  }

  try {
    const identifier = request.ip || request.socket.remoteAddress || 'unknown';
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
      console.error('Upstash rate limiting is unavailable; write requests are failing closed.');
    }
    if (hasUpstashConfig()) {
      response.status(503).json({ error: 'RATE_LIMITER_UNAVAILABLE' });
      return;
    }
    next();
  }
}
