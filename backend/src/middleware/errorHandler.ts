/**
 * Global error handling middleware
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { ValidationError } from 'joi';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  isOperational?: boolean;
}

export class CustomError extends Error implements AppError {
  public statusCode: number;
  public code: string;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code: string = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export async function errorHandler(
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal Server Error';
  let code = error.code || 'INTERNAL_ERROR';

  // Handle specific error types
  if (error instanceof ValidationError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = error.details.map(detail => detail.message).join(', ');
  }

  // Get request context for AI analysis
  const requestContext = {
    method: req.method,
    url: req.url,
    headers: req.headers,
    body: req.body,
    params: req.params,
    query: req.query,
    user: (req as any).user?.id
  };

  // Use AI error handler
  const aiErrorHandler = (await import('../services/ai-error-handler')).aiErrorHandler;
  const analysis = await aiErrorHandler.analyzeError(error, requestContext);
  
  // Log error with AI analysis
  logger.error('Error occurred', {
    error: {
      message: error.message,
      stack: error.stack,
      statusCode,
      code
    },
    request: requestContext,
    aiAnalysis: {
      errorType: analysis.errorType,
      severity: analysis.severity,
      description: analysis.description,
      suggestedActions: analysis.suggestedActions
    }
  });

  // Try AI resolution for 5xx errors
  let resolution = null;
  if (statusCode >= 500) {
    resolution = await aiErrorHandler.resolveError(error, requestContext);
    if (resolution.success) {
      // If AI resolved the error, update response
      res.status(200).json({
        success: true,
        result: resolution.resolution,
        message: resolution.message
      });
      return;
    }
  }

  // Get user-friendly message
  const userMessage = aiErrorHandler.getUserFriendlyMessage(error, analysis);

  // Prepare error response
  const errorResponse: any = {
    error: userMessage,
    code,
    timestamp: new Date().toISOString(),
    path: req.url,
    method: req.method,
    suggestions: analysis.suggestedActions,
    severity: analysis.severity,
    canRetry: aiErrorHandler.canRetry(error, analysis)
  };

  // Include additional debug info in development
  if (process.env.NODE_ENV === 'development') {
    errorResponse.debug = {
      originalError: error.message,
      stack: error.stack,
      aiAnalysis: analysis,
      resolution: resolution
    };
  }

  res.status(statusCode).json(errorResponse);
}

export function notFoundHandler(req: Request, res: Response): void {
  logger.warn('Route not found', {
    method: req.method,
    url: req.url,
    headers: req.headers
  });

  res.status(404).json({
    error: 'Route not found',
    code: 'ROUTE_NOT_FOUND',
    path: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
}

// Async error wrapper
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Common error creators
export const createError = {
  badRequest: (message: string = 'Bad Request') => 
    new CustomError(message, 400, 'BAD_REQUEST'),
  
  unauthorized: (message: string = 'Unauthorized') => 
    new CustomError(message, 401, 'UNAUTHORIZED'),
  
  forbidden: (message: string = 'Forbidden') => 
    new CustomError(message, 403, 'FORBIDDEN'),
  
  notFound: (message: string = 'Not Found') => 
    new CustomError(message, 404, 'NOT_FOUND'),
  
  conflict: (message: string = 'Conflict') => 
    new CustomError(message, 409, 'CONFLICT'),
  
  tooManyRequests: (message: string = 'Too Many Requests') => 
    new CustomError(message, 429, 'TOO_MANY_REQUESTS'),
  
  internalError: (message: string = 'Internal Server Error') => 
    new CustomError(message, 500, 'INTERNAL_ERROR'),
  
  serviceUnavailable: (message: string = 'Service Unavailable') => 
    new CustomError(message, 503, 'SERVICE_UNAVAILABLE')
};
