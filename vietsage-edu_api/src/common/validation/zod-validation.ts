import { BadRequestException } from '@nestjs/common';
import { ZodError, type ZodType } from 'zod';

export type ValidationSource = 'body' | 'query' | 'params';

/**
 * Shared Zod request parser throwing structured BadRequestException
 * handled by GlobalExceptionFilter as VALIDATION_ERROR.
 */
export function parseZod<T>(
  schema: ZodType<T>,
  value: unknown,
  source: ValidationSource = 'body',
): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new BadRequestException({
        message: 'Invalid request payload',
        details: error.issues.map((issue) => ({
          source,
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    throw error;
  }
}
