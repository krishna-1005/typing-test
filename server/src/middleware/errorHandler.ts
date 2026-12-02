import { Request, Response, NextFunction } from 'express';
import { config, redactSecrets } from '../config/env.js';

export interface AppError extends Error {
  statusCode?: number;
  status?: number;
  code?: string;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (res.headersSent) {
    return;
  }

  // Handle malformed JSON request bodies cleanly
  const isJsonSyntaxError =
    err instanceof SyntaxError && 'status' in err && err.status === 400;
  const isCorsError = err.message.startsWith('CORS blocked');

  const statusCode = isJsonSyntaxError
    ? 400
    : isCorsError
    ? 403
    : err.statusCode || err.status || 500;

  const safeLogMessage = redactSecrets(err.message || 'Unknown error');
  console.error(`[Error ${statusCode}]:`, safeLogMessage);

  const clientMessage =
    statusCode >= 500 && config.isProduction
      ? 'An internal server error occurred. Please try again shortly.'
      : isJsonSyntaxError
      ? 'INVALID_JSON: Malformed JSON request payload.'
      : redactSecrets(err.message || 'Internal Server Error');

  res.status(statusCode).json({
    success: false,
    ...(err.code ? { code: err.code } : {}),
    error: clientMessage,
    message: clientMessage,
    ...(config.nodeEnv === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
};
