import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';
import type { ILogger } from '../shared/application/ports';
import {
  ConcurrencyError,
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError,
} from '../shared/domain/errors';

/**
 * Validates an unknown input with a Zod schema and throws a typed ValidationError on failure.
 *
 * @param schema Zod schema contract.
 * @param value Raw request payload.
 * @returns Parsed typed value.
 */
export function parseOrThrow<T>(schema: ZodType<T, ZodTypeDef, unknown>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues.map(
      (issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`,
    );
    throw new ValidationError('Request validation failed', details);
  }
  return result.data;
}

/**
 * Wraps an async Express route handler so rejected promises flow to the centralized error middleware.
 */
export function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
}

/**
 * Centralized Express error handler mapping domain errors to appropriate HTTP status codes.
 */
export function createErrorHandler(logger: ILogger) {
  return (error: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (error instanceof ValidationError) {
      res.status(400).json({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      });
      return;
    }
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        },
      });
      return;
    }
    if (error instanceof NotFoundError) {
      res.status(404).json({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }
    if (error instanceof ConcurrencyError) {
      res.status(409).json({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }
    if (error instanceof ConflictError) {
      res.status(409).json({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }
    if (error instanceof DomainError) {
      res.status(422).json({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected server error';
    logger.error('Unhandled API error', { message });
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred',
      },
    });
  };
}
