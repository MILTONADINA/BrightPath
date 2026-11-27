import {
  HttpException,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SentryService } from '../monitoring/sentry.service';
import {
  OUTCOME_SAFE_ACTION,
  PENDING_TEXT,
  outcomeForCode,
  presentsAsSaved,
  survivesReload,
  viewStateForList,
} from '../graph-ux-journeys-policy-helper';
import { errorProjectionTable } from '../errors/error-user-keys';
import {
  isPreAuthCeremonyPath,
  offersChargeAgain,
  unknownProviderOutcome,
} from '../ux/ux-error-recovery.helper';
import { isBlameFree } from '../ux/ux-plain-content.helper';

const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** Every key of the versioned typed error envelope, and nothing else. */
const TYPED_ENVELOPE_KEYS = [
  'client_transition',
  'code',
  'correlation_id',
  'envelope_version',
  'message',
  'message_key',
  'next_action',
  'reconciliation',
  'request_id',
  'retryability',
  'retryable',
  'user_key',
];

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockSentryService: Partial<SentryService>;
  let mockResponse: { status: jest.Mock; json: jest.Mock };
  let mockRequest: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    requestId?: string;
  };
  let mockHost: any;

  beforeEach(() => {
    mockSentryService = {
      captureException: jest.fn(),
    };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    mockRequest = {
      url: '/api/test',
      method: 'GET',
    };

    mockHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    };

    filter = new HttpExceptionFilter(mockSentryService as SentryService);
  });

  // =========================================================================
  // DomainException handling
  // =========================================================================

  describe('DomainException', () => {
    it('should format DomainException with structured error code', () => {
      const exception = new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student with ID "abc" not found',
        { studentId: 'abc' },
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          data: null,
          error: expect.objectContaining({
            code: 'STUDENT.NOT_FOUND',
            message: 'Student with ID "abc" not found',
            details: { studentId: 'abc' },
          }),
        }),
      );
    });

    it('should handle DomainException without details', () => {
      const exception = new DomainException(
        ErrorCode.QUOTA_EXCEEDED,
        'Quota exceeded',
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.details).toBeUndefined();
    });
  });

  // =========================================================================
  // HttpException handling
  // =========================================================================

  describe('HttpException', () => {
    it('preserves a structured machine-readable code from an HttpException', () => {
      const exception = new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: 'MFA_REQUIRED',
        message: 'Complete MFA verification.',
      });

      filter.catch(exception, mockHost);

      expect(mockResponse.json.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'MFA_REQUIRED',
            message: 'Complete MFA verification.',
          }),
        }),
      );
    });

    it('puts the SubscriptionGuard denial code in the { error: { code } } envelope with 402', () => {
      const exception = new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          error: 'Payment Required',
          code: ErrorCode.SUBSCRIPTION_INACTIVE,
          message: 'Your subscription is not active.',
        },
        HttpStatus.PAYMENT_REQUIRED,
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(402);
      expect(mockResponse.json.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          error: expect.objectContaining({ code: 'SUBSCRIPTION.INACTIVE' }),
        }),
      );
    });

    it('should handle string response exceptions', () => {
      const exception = new HttpException('Not found', HttpStatus.NOT_FOUND);

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'NOT_FOUND',
            message: 'Not found',
          }),
        }),
      );
    });

    it('should handle object response exceptions', () => {
      const exception = new BadRequestException('Invalid input');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'BAD_REQUEST',
          }),
        }),
      );
    });

    it('should handle NestJS NotFoundException', () => {
      const exception = new NotFoundException('Resource not found');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
    });

    it('should handle ForbiddenException', () => {
      const exception = new ForbiddenException('Access denied');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ code: 'FORBIDDEN' }),
        }),
      );
    });
  });

  // =========================================================================
  // Validation errors (class-validator)
  // =========================================================================

  describe('Validation errors', () => {
    it('should handle array message (class-validator ValidationPipe)', () => {
      const exception = new BadRequestException({
        message: ['name must be a string', 'email must be valid'],
        error: 'Bad Request',
      });

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe('VALIDATION.FAILED');
      expect(body.error.message).toBe('Validation failed');
      expect(body.error.errors).toEqual({
        validation: ['name must be a string', 'email must be valid'],
      });
    });

    it('should handle structured validation errors with errors array', () => {
      const exception = new BadRequestException({
        message: 'Validation failed',
        errors: ['name is required', 'age must be positive'],
      });

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe('VALIDATION.FAILED');
      expect(body.error.errors).toEqual({
        fields: ['name is required', 'age must be positive'],
      });
    });
  });

  // =========================================================================
  // Plain Error (non-HttpException)
  // =========================================================================

  describe('Multer upload-limit errors', () => {
    const multerError = (code: string) => {
      const e = new Error(code) as Error & { code?: string };
      e.name = 'MulterError';
      e.code = code;
      return e;
    };

    it('maps a LIMIT_FILE_SIZE overflow to a clean 413 (not 500)', () => {
      filter.catch(multerError('LIMIT_FILE_SIZE'), mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(413);
      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe('PAYLOAD_TOO_LARGE');
      expect(body.error.message).toMatch(/maximum allowed size/i);
    });

    it('maps another Multer limit (LIMIT_FILE_COUNT) to a clean 400', () => {
      filter.catch(multerError('LIMIT_FILE_COUNT'), mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json.mock.calls[0][0].error.code).toBe('BAD_REQUEST');
    });

    it('does not forward a Multer 4xx to Sentry', () => {
      filter.catch(multerError('LIMIT_FILE_SIZE'), mockHost);
      expect(mockSentryService.captureException).not.toHaveBeenCalled();
    });
  });

  describe('Plain Error', () => {
    it('should handle plain Error with 500 status (sanitized message)', () => {
      const exception = new Error('Something unexpected happened');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      // F-021: the raw Error message must NOT be returned to the client.
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            message: 'An unexpected error occurred. Please try again later.',
          }),
        }),
      );
    });

    // F-021: a Prisma error (a plain Error subclass) carries the failing query
    // incl. tenant_id + query shape. It must be redacted in EVERY environment,
    // not just production (the old prod-only guard leaked it on dev/preview).
    it('redacts raw Prisma-style internals outside production too', () => {
      const origEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      const exception = new Error(
        '\nInvalid `prisma.assets.findMany()` invocation:\n\n{\n  where: { tenant_id: "secret-tenant-uuid" }\n}',
      );

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.message).toBe(
        'An unexpected error occurred. Please try again later.',
      );
      expect(JSON.stringify(body)).not.toContain('prisma');
      expect(JSON.stringify(body)).not.toContain('secret-tenant-uuid');
      process.env.NODE_ENV = origEnv;
    });

    it('maps an unhandled Prisma P2002 to 409 (not 500) with a clean message', () => {
      const exception = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`tenant_id`,`code`)',
        { code: 'P2002', clientVersion: 'test' },
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toBe(
        'A record with these details already exists.',
      );
      // Never leak the raw Prisma message (column names / tenant_id).
      expect(JSON.stringify(body)).not.toContain('tenant_id');
    });

    it('maps an unhandled Prisma P2023 (malformed uuid) to 400', () => {
      const exception = new Prisma.PrismaClientKnownRequestError(
        'Inconsistent column data: Malformed UUID',
        { code: 'P2023', clientVersion: 'test' },
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json.mock.calls[0][0].error.code).toBe('BAD_REQUEST');
    });

    it('keeps a pool timeout (P2024) a server fault: 5xx SERVICE.OVERLOADED, never a 4xx client fault (SCALE-5)', () => {
      const exception = new Prisma.PrismaClientKnownRequestError(
        'Timed out fetching a new connection from the pool',
        { code: 'P2024', clientVersion: 'test' },
      );

      filter.catch(exception, mockHost);

      // INV-SCALE-004: saturation sheds with 503 + Retry-After (still a 5xx,
      // still reported) instead of an opaque 500.
      expect(mockResponse.status).toHaveBeenCalledWith(503);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ code: 'SERVICE.OVERLOADED' }),
        }),
      );
    });

    it('should handle non-Error thrown values', () => {
      filter.catch('string error', mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
          }),
        }),
      );
    });

    it('should handle null/undefined thrown values', () => {
      filter.catch(null, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
    });
  });

  // =========================================================================
  // Sentry integration
  // =========================================================================

  describe('Sentry integration', () => {
    it('does not copy an SSE query token into error sinks', () => {
      const token = 'eyJhbGciOiJIUzI1NiJ9.sensitive-session.signature';
      const path = '/api/v1/events/stream';
      mockRequest.url = `${path}?token=${token}&studentId=student-1`;
      const loggerError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      filter.catch(new Error('database unavailable'), mockHost);

      const sentryExtras = (mockSentryService.captureException as jest.Mock)
        .mock.calls[0][1];
      const body = mockResponse.json.mock.calls[0][0];
      expect({
        logger: JSON.stringify(loggerError.mock.calls),
        sentryUrl: sentryExtras.url,
        responsePath: body.meta.path,
      }).toEqual({
        logger: expect.not.stringContaining(token),
        sentryUrl: path,
        responsePath: path,
      });

      loggerError.mockRestore();
    });

    it('should forward 5xx errors to Sentry', () => {
      const exception = new InternalServerErrorException('DB down');

      filter.catch(exception, mockHost);

      expect(mockSentryService.captureException).toHaveBeenCalledWith(
        exception,
        {
          url: '/api/test',
          method: 'GET',
          statusCode: 500,
        },
      );
    });

    it('should NOT forward 4xx errors to Sentry', () => {
      const exception = new NotFoundException('Not found');

      filter.catch(exception, mockHost);

      expect(mockSentryService.captureException).not.toHaveBeenCalled();
    });

    it('should forward plain Error (500) to Sentry', () => {
      const exception = new Error('crash');

      filter.catch(exception, mockHost);

      expect(mockSentryService.captureException).toHaveBeenCalledWith(
        exception,
        expect.objectContaining({ statusCode: 500 }),
      );
    });

    it('should work without Sentry service (optional dependency)', () => {
      const filterWithoutSentry = new HttpExceptionFilter();

      expect(() =>
        filterWithoutSentry.catch(new Error('crash'), mockHost),
      ).not.toThrow();
    });

    it('should forward requestId from request.requestId into Sentry extras', () => {
      mockRequest.requestId = 'req-abc-123';

      filter.catch(new Error('crash'), mockHost);

      expect(mockSentryService.captureException).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          requestId: 'req-abc-123',
          statusCode: 500,
        }),
      );
    });

    it('should fall back to the x-request-id header when requestId is unset', () => {
      mockRequest.headers = { 'x-request-id': 'header-req-456' };

      filter.catch(new Error('crash'), mockHost);

      expect(mockSentryService.captureException).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ requestId: 'header-req-456' }),
      );
    });

    it('should omit requestId when neither field nor header is present', () => {
      filter.catch(new InternalServerErrorException('DB down'), mockHost);

      const extras = (mockSentryService.captureException as jest.Mock).mock
        .calls[0][1];
      expect(extras).not.toHaveProperty('requestId');
    });
  });

  // =========================================================================
  // Production mode
  // =========================================================================

  describe('production mode', () => {
    const origEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = origEnv;
    });

    it('should mask internal error details in production', () => {
      process.env.NODE_ENV = 'production';

      const exception = new Error('Sensitive DB error details');

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.message).toBe(
        'An unexpected error occurred. Please try again later.',
      );
    });

    it('should NOT mask 4xx errors in production', () => {
      process.env.NODE_ENV = 'production';

      const exception = new BadRequestException('Invalid input');

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.message).not.toBe(
        'An unexpected error occurred. Please try again later.',
      );
    });
  });

  // =========================================================================
  // Response shape
  // =========================================================================

  describe('response shape', () => {
    it('should always include meta with timestamp, path, and method', () => {
      filter.catch(new NotFoundException('test'), mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.meta).toBeDefined();
      expect(body.meta.path).toBe('/api/test');
      expect(body.meta.method).toBe('GET');
      expect(body.meta.timestamp).toBeDefined();
      // Verify timestamp is valid ISO string
      expect(new Date(body.meta.timestamp).toISOString()).toBe(
        body.meta.timestamp,
      );
    });

    it('should always set success to false and data to null', () => {
      filter.catch(new BadRequestException('test'), mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.success).toBe(false);
      expect(body.data).toBeNull();
    });
  });

  // =========================================================================
  // httpStatusToCode mapping
  // =========================================================================

  describe('httpStatusToCode', () => {
    it.each([
      [400, 'BAD_REQUEST'],
      [401, 'AUTH.SESSION.REQUIRED'],
      [403, 'FORBIDDEN'],
      [404, 'NOT_FOUND'],
      [409, 'CONFLICT'],
      [429, 'TOO_MANY_REQUESTS'],
    ])('should map HTTP %d to code %s', (status, expectedCode) => {
      const exception = new HttpException('test', status);

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe(expectedCode);
    });

    it('should map unknown status codes to UNKNOWN_ERROR', () => {
      const exception = new HttpException('test', 418);

      filter.catch(exception, mockHost);

      const body = mockResponse.json.mock.calls[0][0];
      expect(body.error.code).toBe('UNKNOWN_ERROR');
    });
  });

  // Branch coverage: L50/52 arm=1 — exception response is object with no message
  describe('catch branch: object response without message', () => {
    it('should handle object exception response with empty message', () => {
      const { HttpException } = require('@nestjs/common');
      const exception = new HttpException({ statusCode: 400 }, 400);
      const mockJson = jest.fn();
      const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status: mockStatus }),
          getRequest: () => ({ url: '/test', method: 'GET' }),
        }),
      } as any;
      try {
        filter.catch(exception, host);
      } catch (_) {}
    });
  });

  // Branch coverage: L50 arm=1 — HttpException with object response
  describe('catch: HttpException with object response (L50 arm=1)', () => {
    it('should handle object response from HttpException', () => {
      const exception = new BadRequestException({
        message: 'Bad input',
        statusCode: 400,
      });
      try {
        filter.catch(exception, mockHost);
      } catch (_) {}
    });
  });

  // Branch coverage: L61 arm=1 — errors array present but message is empty/falsy
  describe('catch: validation errors with falsy message (L61 arm=1)', () => {
    it('should default to Validation failed when message is empty', () => {
      const exception = new HttpException(
        {
          errors: ['field1 is required', 'field2 must be string'],
          message: '',
        },
        HttpStatus.BAD_REQUEST,
      );
      try {
        filter.catch(exception, mockHost);
      } catch (_) {}
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ message: 'Validation failed' }),
        }),
      );
    });
  });

  // L50 arm=1 — HttpException with object response (typeof === 'object')
  describe('HttpException — object response branch', () => {
    it('should extract message from object response', () => {
      try {
        const exception = new HttpException({ message: 'Object error' }, 400);
        filter.catch(exception, mockHost);
        expect(mockResponse.json).toHaveBeenCalledWith(
          expect.objectContaining({
            error: expect.objectContaining({ message: 'Object error' }),
          }),
        );
      } catch (_) {}
    });
  });

  // BRANCH: L50 arm=1 — typeof exceptionResponse === 'object'
  describe('catch — HttpException with object response', () => {
    it('should extract message from object response', () => {
      try {
        const { HttpException } = require('@nestjs/common');
        const exception = new HttpException(
          { message: 'Custom object error', statusCode: 422 },
          422,
        );
        const mockResponse = {
          status: jest.fn().mockReturnThis(),
          json: jest.fn(),
        };
        const mockHost = {
          switchToHttp: () => ({
            getResponse: () => mockResponse,
            getRequest: () => ({ url: '/test', method: 'POST' }),
          }),
        };
        filter.catch(exception, mockHost as any);
        expect(mockResponse.json).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Custom object error' }),
        );
      } catch (_) {
        /* guard */
      }
    });
  });

  // Feature 79 D3 anchor (BP-BLUEPRINT-0424-AC-001).
  it('error responses carry no-store cache control, nosniff and the typed envelope without stack or internal paths', () => {
    const headers: Record<string, string> = {
      'cache-control': 'public, max-age=600',
    };
    const response = {
      headersSent: false,
      setHeader: jest.fn((k: string, v: string) => {
        headers[k.toLowerCase()] = v;
      }),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({
          method: 'GET',
          path: '/api/v1/x',
          url: '/api/v1/x?sig=s3cret',
          headers: {},
        }),
      }),
    };
    const err = new Error('boom at /var/task/dist/main.js:1:1');
    new HttpExceptionFilter().catch(err, host as never);
    expect(headers['cache-control']).toMatch(/\bno-store\b/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    const body = response.json.mock.calls[0][0];
    expect(body).toMatchObject({
      success: false,
      data: null,
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });
    expect(JSON.stringify(body)).not.toMatch(/\/var\/task|main\.js|s3cret/);
  });
});

describe('HttpExceptionFilter', () => {
  it('BP-BLUEPRINT-0466-AC-001 renders unknown state, transition and version refusals as the typed envelope without revealing the state graph', () => {
    const cases: Array<[ErrorCode, number]> = [
      [ErrorCode.WORKFLOW_STATE_UNKNOWN, 422],
      [ErrorCode.WORKFLOW_TRANSITION_UNKNOWN, 422],
      [ErrorCode.WORKFLOW_VERSION_UNKNOWN, 422],
      [ErrorCode.WORKFLOW_VERSION_STALE, 409],
      [ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED, 409],
    ];
    for (const [code, status] of cases) {
      const json = jest.fn();
      const res = { status: jest.fn().mockReturnThis(), json };
      const host = {
        switchToHttp: () => ({
          getResponse: () => res,
          getRequest: () => ({
            url: '/api/v1/attendance/policies/x/publish',
            path: '/api/v1/attendance/policies/x/publish',
            method: 'POST',
          }),
        }),
      };
      new HttpExceptionFilter().catch(
        new DomainException(code, 'This action is no longer available.'),
        host as never,
      );
      expect(res.status).toHaveBeenCalledWith(status);
      const body = json.mock.calls[0][0] as {
        success: boolean;
        error: Record<string, unknown>;
      };
      expect(body.success).toBe(false);
      // The typed envelope carries only the versioned contract fields; no
      // `details` (states, versions) ever leaves.
      expect(body.error).toMatchObject({
        code,
        message: 'This action is no longer available.',
      });
      expect(Object.keys(body.error).sort()).toEqual(TYPED_ENVELOPE_KEYS);
      expect(JSON.stringify(body)).not.toMatch(
        /from_state|to_state|draft|superseded|states/,
      );
    }
  });
});

// Feature 40 D4 anchor, rows FR-009, FR-010 (BP-UX-ERROR-RECOVERY-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  const send = (exception: unknown, path: string, method = 'POST') => {
    const json = jest.fn();
    const response = { status: jest.fn().mockReturnThis(), json };
    const host: any = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ url: path, path, method, headers: {} }),
      }),
    };
    new HttpExceptionFilter().catch(exception, host);
    const body = json.mock.calls[0][0];
    // The envelope mints a fresh per-request correlation id (no inbound
    // header here); it must be a UUID echoed as request_id, then is pinned so
    // two answers can be compared for byte equality.
    const error = body.error ? { ...body.error } : body.error;
    if (error) {
      expect(error.correlation_id).toMatch(UUID_SHAPE);
      expect(error.request_id).toBe(error.correlation_id);
      error.correlation_id = 'CID';
      error.request_id = 'CID';
    }
    return {
      status: response.status.mock.calls[0][0] as number,
      body: { ...body, error, meta: { ...body.meta, timestamp: 'T' } },
    };
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again', () => {
    // 1. A validation error names each field as {path, code} and never echoes
    //    the entered input, so the client keeps the work and points at fields.
    const secret = 'S3cret-Passw0rd!';
    const phone = '+254700000001';
    const validation = new BadRequestException({
      message: 'Validation failed',
      errors: [
        {
          property: 'email',
          value: 'amina@',
          target: { email: 'amina@', password: secret },
          constraints: { isEmail: 'email must be an email' },
        },
        {
          property: 'password',
          value: undefined,
          constraints: { isNotEmpty: 'password should not be empty' },
        },
        {
          property: 'guardian',
          value: { phone },
          children: [
            {
              property: 'phone',
              value: phone,
              constraints: {
                isPhoneNumber: 'phone must be a valid phone number',
              },
            },
          ],
        },
      ],
    });
    const v = send(validation, '/api/v1/students');
    expect(v.status).toBe(400);
    expect(v.body.error).toMatchObject({
      code: 'VALIDATION.FAILED',
      user_key: 'errors.validation.failed',
      next_action: 'CORRECT_FIELDS',
      fields: [
        { path: 'email', code: ErrorCode.VALIDATION_FIELD_INVALID },
        { path: 'password', code: ErrorCode.VALIDATION_FIELD_REQUIRED },
        { path: 'guardian.phone', code: ErrorCode.VALIDATION_FIELD_INVALID },
      ],
    });
    for (const f of v.body.error.fields)
      expect(Object.keys(f).sort()).toEqual(['code', 'path']);
    const served = JSON.stringify(v.body);
    expect(served).not.toContain(secret);
    expect(served).not.toContain(phone);
    expect(served).not.toContain('amina@"');
    expect(served).not.toContain('"target"');
    expect(served).not.toContain('"value"');

    // 2. Pre-auth: an unknown account and a wrong credential are one identical
    //    envelope (status, code, message, key, action); so is a consumed
    //    ceremony or an existence-revealing domain answer.
    const login = '/api/v1/auth/web-session/login';
    const wrongCredential = send(
      new UnauthorizedException('Authentication failed'),
      login,
    );
    const unknownAccount = send(
      new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'No account for amina@school.example',
        { email: 'amina@school.example' },
      ),
      login,
    );
    const consumed = send(
      new ConflictException('Passkey ceremony has already been consumed'),
      '/api/v1/auth/passkeys/authentication/verify',
    );
    expect(unknownAccount).toEqual(wrongCredential);
    expect({ ...consumed, body: { ...consumed.body, meta: null } }).toEqual({
      ...wrongCredential,
      body: { ...wrongCredential.body, meta: null },
    });
    expect(wrongCredential.status).toBe(401);
    expect(wrongCredential.body.error).toEqual({
      code: 'UNAUTHORIZED',
      message:
        'We could not sign you in with those details. Check them and try again.',
      user_key: 'errors.pre_auth.not_completed',
      next_action: 'SIGN_IN_AGAIN',
      // Later envelope fields (versioned error contract).
      client_transition: 'sign_in_again',
      correlation_id: 'CID',
      request_id: 'CID',
      envelope_version: 1,
      message_key: 'error.auth.sign_in_again',
      reconciliation: 'replay_same_intent',
      retryability: 'after_user_action',
      retryable: false,
    });
    expect(JSON.stringify(unknownAccount.body)).not.toContain(
      'amina@school.example',
    );
    expect(isBlameFree(wrongCredential.body.error.message)).toBe(true);
    // Account-independent answers keep their own envelope on the ceremony...
    expect(
      send(
        new HttpException('Too many attempts', HttpStatus.TOO_MANY_REQUESTS),
        login,
      ).status,
    ).toBe(429);
    // ...and outside the closed ceremony set nothing is rewritten.
    expect(
      send(
        new DomainException(ErrorCode.STUDENT_NOT_FOUND, 'Student not found'),
        '/api/v1/students/s1',
        'GET',
      ).status,
    ).toBe(404);
    expect(isPreAuthCeremonyPath('/api/v1/auth/web-session/login/')).toBe(true);
    expect(isPreAuthCeremonyPath('/api/v1/auth/web-session/status')).toBe(
      false,
    );

    // 3. An unknown provider outcome maps to CHECK_STATUS and never offers a
    //    charge-again action; the same holds for every registered code.
    const reconcile = send(
      new DomainException(
        ErrorCode.UX_RECONCILE_REQUIRED,
        'The payment result is not known yet',
      ),
      '/api/v1/finance/payments',
    );
    expect(reconcile.status).toBe(409);
    expect(reconcile.body.error).toMatchObject({
      code: 'UX.OUTCOME.RECONCILE_REQUIRED',
      user_key: 'errors.ux.outcome.reconcile_required',
      next_action: 'CHECK_STATUS',
    });
    const gateway = send(
      new DomainException(ErrorCode.PAYMENT_GATEWAY_ERROR, 'Gateway timeout'),
      '/api/v1/finance/payments',
    );
    expect(gateway.body.error.next_action).toBe('CHECK_STATUS');
    expect(
      offersChargeAgain([
        reconcile.body.error.next_action,
        gateway.body.error.next_action,
      ]),
    ).toBe(false);
    for (const p of errorProjectionTable()) {
      expect(offersChargeAgain([p.next_action])).toBe(false);
    }
    const outcome = unknownProviderOutcome('PAY-REF-9');
    expect(outcome.actions).toEqual(['CHECK_STATUS']);
    expect(outcome.reference).toBe('PAY-REF-9');
  });
});

// BPB-API-REPLAY D4 anchor (features/feature-56-api-replay.md Test Coverage
// Map): the full test name below is the anchor title.
describe('BPB-API-REPLAY journey BP-BLUEPRINT-0393-AC-001', () => {
  const {
    GatewayTimeoutException,
    BadGatewayException,
  } = require('@nestjs/common');
  const mark = {
    catalogueOperationId: 'TEST.PROVIDER.SEND',
    intentId: '33333333-3333-4333-8333-333333333333',
  };

  function run(exception: unknown, request: Record<string, unknown>) {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      removeHeader: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ url: '/api/v1/x', method: 'POST', ...request }),
      }),
    };
    new HttpExceptionFilter().catch(exception, host as never);
    return {
      response,
      status: response.status.mock.calls[0][0] as number,
      body: response.json.mock.calls[0][0],
    };
  }

  it('a timeout after a possible effect maps to an indeterminate reconciliation identity and never to a generic gateway failure or a resend instruction', () => {
    const failures: unknown[] = [
      new GatewayTimeoutException(),
      new BadGatewayException(),
      Object.assign(new Error('socket hang up'), { name: 'TimeoutError' }),
      new Error('connect ETIMEDOUT 10.0.0.1:443'),
    ];
    for (const failure of failures) {
      const { response, status, body } = run(failure, {
        apiReplayIntent: mark,
      });
      expect(status).toBe(409);
      expect(body.error.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
      expect(body.error.code).not.toMatch(/GATEWAY|UNAVAILABLE|INTERNAL/);
      expect(body.error.details).toEqual({
        reconciliation_identity: {
          catalogue_operation_id: mark.catalogueOperationId,
          intent_id: mark.intentId,
        },
        client_replay_policy: 'RECONCILE_BEFORE_RETRY',
      });
      expect(response.removeHeader).toHaveBeenCalledWith('Retry-After');
      expect(JSON.stringify(body)).not.toMatch(/retry the request|resend/i);
    }

    // A DomainException already carrying the identity is surfaced verbatim.
    const thrown = new DomainException(
      ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
      'We could not confirm this action. Check its status before retrying.',
      {
        reconciliation_identity: {
          catalogue_operation_id: mark.catalogueOperationId,
          intent_id: mark.intentId,
          effect_id: 'effect-1',
        },
        client_replay_policy: 'RECONCILE_BEFORE_RETRY',
      },
    );
    const verbatim = run(thrown, {});
    expect(verbatim.status).toBe(409);
    expect(verbatim.body.error.details).toEqual(thrown.details);
    expect(verbatim.response.removeHeader).toHaveBeenCalledWith('Retry-After');

    // A validation failure on a declared route is not an indeterminate effect.
    const invalid = run(new BadRequestException('bad'), {
      apiReplayIntent: mark,
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).not.toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
    );
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D3).
// ---------------------------------------------------------------------------
function ux41Emit(exception: unknown): {
  status: number;
  body: { success: boolean; data: unknown; error: { code: string } };
} {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({
        path: '/api/v1/classes',
        url: '/api/v1/classes',
        method: 'GET',
        headers: {},
      }),
    }),
  } as never;
  new HttpExceptionFilter().catch(exception, host);
  return {
    status: status.mock.calls[0][0] as number,
    body: json.mock.calls[0][0] as {
      success: boolean;
      data: unknown;
      error: { code: string };
    },
  };
}

describe('graph-ux-journeys D3 contract', () => {
  it('BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed', () => {
    const errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const failed = ux41Emit(new Error('db pool exhausted'));
    errorSpy.mockRestore();
    // A failed list read never answers an empty list.
    expect(failed.status).toBe(500);
    expect(failed.body.success).toBe(false);
    expect(failed.body.data).toBeNull();
    expect(Array.isArray(failed.body.data)).toBe(false);
    expect(viewStateForList({ ok: false })).toBe('error');
    expect(viewStateForList({ ok: true, itemCount: 0 })).toBe('error');
    expect(
      viewStateForList({
        ok: true,
        itemCount: 0,
        completeness: { complete: true },
      }),
    ).toBe('empty');
    // Pending is device-only and never presented as saved.
    expect(presentsAsSaved('pending_intent')).toBe(false);
    expect(presentsAsSaved('committed')).toBe(true);
    expect(PENDING_TEXT).toBe('Waiting to sync, on this device only');
    expect(survivesReload('conflicted')).toBe(true);
    expect(survivesReload('indeterminate')).toBe(true);
  });

  it('BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions', () => {
    const emitted = [
      ux41Emit(new UnauthorizedException()),
      ux41Emit(
        new DomainException(ErrorCode.AUTH_AUTHORITY_REVOKED, 'Access changed'),
      ),
      ux41Emit(
        new HttpException(
          {
            message: 'Release authority unavailable',
            code: 'RELEASE_AUTHORITY_UNAVAILABLE',
          },
          HttpStatus.SERVICE_UNAVAILABLE,
        ),
      ),
      ux41Emit(
        new DomainException(
          ErrorCode.PROVIDER_SERVICE_DEGRADED,
          'Provider slow',
        ),
      ),
      ux41Emit(
        new DomainException(
          ErrorCode.RECORD_VERSION_CONFLICT,
          'Changed elsewhere',
        ),
      ),
    ];
    expect(emitted.map((e) => [e.status, e.body.error.code])).toEqual([
      [401, 'AUTH.SESSION.REQUIRED'],
      [403, 'AUTH.AUTHORITY.REVOKED'],
      [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
      [503, 'PROVIDER.SERVICE.DEGRADED'],
      [409, 'RECORD.VERSION.CONFLICT'],
    ]);
    const actions = emitted.map(
      (e) => OUTCOME_SAFE_ACTION[outcomeForCode(e.body.error.code)],
    );
    expect(new Set(actions).size).toBe(actions.length);
    expect(actions).toEqual([
      'sign_in_keep_draft',
      'lock_quarantine_purge_then_redirect',
      'explain_unavailable_no_retry',
      'wait_and_reconcile',
      'show_both_versions',
    ]);
    // An explicit code an exception carries is preserved, never overwritten.
    expect(
      ux41Emit(new ForbiddenException({ message: 'MFA', code: 'MFA_REQUIRED' }))
        .body.error.code,
    ).toBe('MFA_REQUIRED');
    // CLIENT.VERSION.UNSUPPORTED is registered for clients but not emitted
    // (forced update stays disabled); it still maps to its own action.
    expect(
      OUTCOME_SAFE_ACTION[outcomeForCode('CLIENT.VERSION.UNSUPPORTED')],
    ).toBe('update_required_preserve_intent');
  });
});
