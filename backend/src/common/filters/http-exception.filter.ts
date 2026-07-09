import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  Optional,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainException } from '../errors/domain.exception';
import { SentryService } from '../monitoring/sentry.service';
import { mapPrismaError } from './prisma-error.mapper';

/**
 * Global exception filter — formats all errors in standard API response format.
 * Handles both generic HttpExceptions and domain-specific DomainExceptions (Batch 1.3).
 *
 * DomainException responses include a structured error code (e.g., ATTENDANCE.RECORD.ALREADY_EXISTS)
 * that web and Flutter clients can switch on for domain-specific UX handling.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(@Optional() private readonly sentryService?: SentryService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let code: string = 'INTERNAL_SERVER_ERROR';
    let details: Record<string, unknown> | null = null;
    let validationErrors: Record<string, string[]> | null = null;

    const prismaMapped = mapPrismaError(exception);

    if (exception instanceof DomainException) {
      // Domain-specific error — use the structured error code
      status = exception.getStatus();
      code = exception.code;
      message = (exception.getResponse() as Record<string, unknown>)
        .message as string;
      details = exception.details || null;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as Record<string, unknown>;
        message = (responseObj.message as string) || message;

        // Handle validation errors (from class-validator via ValidationPipe)
        if (Array.isArray(responseObj.message)) {
          message = 'Validation failed';
          validationErrors = { validation: responseObj.message as string[] };
          code = 'VALIDATION.FAILED';
        } else if (responseObj.errors && Array.isArray(responseObj.errors)) {
          // Handle structured validation errors from our custom exceptionFactory
          message = (responseObj.message as string) || 'Validation failed';
          validationErrors = { fields: responseObj.errors as string[] };
          code = 'VALIDATION.FAILED';
        }
      }

      // Use generic HTTP status code mapping if no domain code set.
      // 'INTERNAL_SERVER_ERROR' is the sentinel initial value of `code`,
      // not an ErrorCode member, so the comparison is intentional.
      if (code === 'INTERNAL_SERVER_ERROR') {
        code = this.httpStatusToCode(status);
      }
    } else if (prismaMapped) {
      // Systemic safety net: an UNHANDLED Prisma input/constraint error (P2002
      // unique, P2023 malformed uuid, P2000 value-too-long, …) would otherwise
      // fall through to the generic 500 below. Map the client-fault codes to
      // the correct 4xx so a bad request never masquerades as a server error.
      // mapPrismaError returns null for genuine server faults (pool/timeout),
      // which then take the 500 path and alert. The raw Prisma message (which
      // leaks the failing query + tenant_id) is never sent — a clean one is.
      status = prismaMapped.status;
      code = prismaMapped.code;
      message = prismaMapped.message;
      this.logger.warn(
        `Prisma error mapped to ${status} on ${request.method} ${request.url}: ${
          (exception as { code?: string }).code ?? 'validation'
        }`,
      );
    } else if (exception instanceof Error) {
      // F-021: never surface a raw non-HttpException message to the client.
      // These carry internal detail (e.g. Prisma logs the failing query incl.
      // the tenant_id and the full query shape). Log the original server-side
      // for diagnosis, but return a generic message in EVERY environment — the
      // previous prod-only redaction below leaked internals on dev/preview.
      this.logger.error(
        `Unexpected error: ${exception.message}`,
        exception.stack,
        `${request.method} ${request.url}`,
      );
      message = 'An unexpected error occurred. Please try again later.';
      details = null;
    }

    // Forward 5xx (unexpected) errors to Sentry for alerting.
    // `status` is narrowed to an HttpStatus enum value by the assignments
    // above; the numeric threshold is intentional and ESLint would
    // otherwise flag it as an unsafe enum/number comparison.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
    if (status >= 500 && this.sentryService) {
      // Carry the per-request correlation id into Sentry so a 500 can be tied
      // back to the structured HTTP log line (LoggingInterceptor sets both
      // request.requestId and the X-Request-Id header).
      const requestId =
        (request as Request & { requestId?: string }).requestId ??
        (request.headers?.['x-request-id'] as string | undefined);
      this.sentryService.captureException(exception, {
        url: request.url,
        method: request.method,
        statusCode: status,
        ...(requestId && { requestId }),
      });
    }

    // Don't expose internal error details in production
    if (
      process.env.NODE_ENV === 'production' &&
      status === HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      message = 'An unexpected error occurred. Please try again later.';
      details = null;
    }

    // justified: canonical error-envelope builder — this is the ONE place
    // success:false is correct, paired with the real HTTP status set below.
    const errorResponse = {
      success: false,
      data: null,
      error: {
        code,
        message,
        ...(details && { details }),
        ...(validationErrors && { errors: validationErrors }),
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: request.url,
        method: request.method,
      },
    };

    response.status(status).json(errorResponse);
  }

  private httpStatusToCode(status: number): string {
    const codeMap: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
      502: 'BAD_GATEWAY',
      503: 'SERVICE_UNAVAILABLE',
    };
    return codeMap[status] || 'UNKNOWN_ERROR';
  }
}
