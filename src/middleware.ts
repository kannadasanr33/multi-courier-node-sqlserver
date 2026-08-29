import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { config } from './config';
import { logger } from './logger';
import { uuid } from './utils';
import { CourierError } from './types';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestId(req: Request, _res: Response, next: NextFunction) {
  req.requestId = String(req.header('x-request-id') || uuid());
  next();
}

function isPublicPath(path: string) {
  return path === '/health' || path === '/api-docs.json' || path === '/api-docs' || path.startsWith('/api-docs/');
}

export function apiKey(req: Request, res: Response, next: NextFunction) {
  if (!config.apiKey || isPublicPath(req.path)) return next();
  if (req.header('x-api-key') !== config.apiKey) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid API key', request_id: req.requestId }
    });
  }
  next();
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  logger.error({ err, request_id: req.requestId }, 'request_failed');

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        fields: err.issues.map(i => ({ field: i.path.join('.'), message: i.message })),
        request_id: req.requestId
      }
    });
  }

  if (err instanceof CourierError) {
    const status = err.code === 'COURIER_AUTH_FAILED' ? 502 : err.retryable ? 503 : 502;
    return res.status(status).json({
      success: false,
      error: { code: err.code, message: err.message, request_id: req.requestId }
    });
  }

  const e = err as Error;
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error', request_id: req.requestId }
  });
}
