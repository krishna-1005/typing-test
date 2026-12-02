/**
 * VocaLearn — Production Security & Rate-Limiting Middleware
 * Zero-dependency HTTP security headers and configurable sliding-window rate limiter.
 */

import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.js';

/**
 * Applies defensive HTTP response headers compatible with HTML5 `<video>` streaming
 * and React SPA frontends.
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Allow cross-origin video/audio playback when frontend and API are hosted on separate domains
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

  if (config.isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  skip?: (req: Request) => boolean;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Creates a memory-backed IP rate limiter setting standard RateLimit-* response headers
 * and returning HTTP 429 cleanly when limits are exceeded.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const { windowMs, maxRequests, message, skip } = options;
  const buckets = new Map<string, RateLimitBucket>();

  // Periodically prune expired buckets so long-running processes stay memory-bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 60_000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    if (skip?.(req)) {
      next();
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(clientIp);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 1, resetAt: now + windowMs };
      buckets.set(clientIp, bucket);
    } else {
      bucket.count += 1;
    }

    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (bucket.count > maxRequests) {
      res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: message,
        message,
        retryAfterSeconds: resetSeconds,
      });
      return;
    }

    next();
  };
}

