import express, { Express } from 'express';
import cors from 'cors';
import apiRouter from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { config } from './config/env.js';

export const createApp = (): Express => {
  const app = express();

  // CORS Middleware supporting localhost and 127.0.0.1
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);
        if (config.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.use(config.apiPrefix, apiRouter);

  // Root endpoint info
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

  // 404 & Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
