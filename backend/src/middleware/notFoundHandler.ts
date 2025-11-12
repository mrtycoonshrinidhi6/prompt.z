/**
 * 404 Not Found handler middleware
 */

import { Request, Response } from 'express';
import { logger } from '../utils/logger';

export function notFoundHandler(req: Request, res: Response): void {
  logger.warn('Route not found', {
    method: req.method,
    url: req.url,
    headers: req.headers,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });

  res.status(404).json({
    error: 'Route not found',
    code: 'ROUTE_NOT_FOUND',
    path: req.url,
    method: req.method,
    timestamp: new Date().toISOString(),
    message: 'The requested resource was not found on this server'
  });
}
