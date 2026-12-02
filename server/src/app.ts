import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import apiRouter from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { createRateLimiter, securityHeaders } from './middleware/security.js';
import { config } from './config/env.js';

export const createApp = (): Express => {
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(securityHeaders);

  // Strict origin-checked CORS allowing configured production origins (+ local dev outside production)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.trim().replace(/\/+$/, '');
        if (config.allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${normalized}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Range', 'X-Upload-Delete-Token'],
      exposedHeaders: [
        'Content-Range',
        'Accept-Ranges',
        'Content-Length',
        'RateLimit-Limit',
        'RateLimit-Remaining',
        'RateLimit-Reset',
      ],
    })
  );

  // Bounded body parsers
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Global API rate limiter (excludes HTTP 206 video seek requests so seeking never throttles)
  const apiRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
    message: 'Too many API requests from this client IP. Please slow down and try again shortly.',
    skip: (req: Request) =>
      req.method === 'GET' && req.path.startsWith('/transcribe/video/'),
  });

  app.use(config.apiPrefix, apiRateLimiter, apiRouter);

  // Optional single-service production static client serving + SPA nested route fallback
  const clientDistDir = path.resolve(process.cwd(), '../client/dist');
  const clientIndexHtml = path.join(clientDistDir, 'index.html');
  if (config.serveClientDist && fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir, { maxAge: '1d', index: false }));

    app.get(/^(?!\/api(?:\/|$)).*/, (req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      res.sendFile(clientIndexHtml);
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'VocaLearn API',
        tagline: 'Learn English. Listen Better. Type Faster.',
        status: 'active',
        endpoints: {
          health: `${config.apiPrefix}/health`,
          status: `${config.apiPrefix}/status`,
        },
      });
    });
  }

  // 404 & Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
