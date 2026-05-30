import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';

/**
 * Custom API error class
 */
export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
    public details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static badRequest(message: string, details?: Record<string, string[]>): ApiError {
    return new ApiError(400, message, 'BAD_REQUEST', details);
  }

  static unauthorized(message = 'Unauthorized'): ApiError {
    return new ApiError(401, message, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Forbidden'): ApiError {
    return new ApiError(403, message, 'FORBIDDEN');
  }

  static notFound(message = 'Not found'): ApiError {
    return new ApiError(404, message, 'NOT_FOUND');
  }

  static quotaExceeded(message: string): ApiError {
    return new ApiError(402, message, 'QUOTA_EXCEEDED');
  }

  static conflict(message: string): ApiError {
    return new ApiError(409, message, 'CONFLICT');
  }

  static internal(message = 'Internal server error'): ApiError {
    return new ApiError(500, message, 'INTERNAL_ERROR');
  }
}

/**
 * Global error handler middleware
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log error
  console.error(`[Error] ${req.method} ${req.path}:`, err);

  // Handle known API errors
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details,
    });
    return;
  }

  // Handle validation errors from express-validator or similar
  if (err.name === 'ValidationError') {
    res.status(400).json({
      error: 'Validation error',
      code: 'VALIDATION_ERROR',
      details: (err as any).details,
    });
    return;
  }

  // Handle SQL errors
  if (err.name === 'RequestError' || err.name === 'ConnectionError') {
    res.status(500).json({
      error: 'Database error',
      code: 'DATABASE_ERROR',
      ...(env.isDev && { details: err.message }),
    });
    return;
  }

  // Generic error response
  res.status(500).json({
    error: env.isDev ? err.message : 'Internal server error',
    code: 'INTERNAL_ERROR',
    ...(env.isDev && { stack: err.stack }),
  });
}

/**
 * Async handler wrapper to catch errors in async route handlers
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
