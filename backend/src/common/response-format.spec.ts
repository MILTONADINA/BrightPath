/**
 * Response Format Contract Tests
 *
 * Verifies that the global ResponseInterceptor + HttpExceptionFilter enforces
 * the standard response envelope that ALL surfaces (web portal, Flutter, PWA)
 * parse and depend on:
 *
 *   Success:   { success: true,  data: T | null, meta?: { timestamp, ... } }
 *   Error:     { success: false, data: null, error: { code, message, [errors?] } }
 *   Validation:  error.errors includes field-level detail
 *
 * Strategy:
 *   - Build a purpose-built NestJS TestingModule with a stub controller that
 *     exposes routes for each scenario (success, error, validation)
 *   - Apply the real ResponseInterceptor and HttpExceptionFilter (no mocking)
 *     so tests verify actual production behaviour, not mock responses
 *   - Drive requests with supertest
 */

import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  ValidationPipe,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
  HttpException,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { IsString, IsEmail, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import request = require('supertest');
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { statusColourViolations } from './ux/ux-status-semantics.helper';

// ── Stub DTO for validation tests ──────────────────────────────────────────

class CreateItemDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  quantity: number;
}

// ── Stub controller exposing one route per scenario ───────────────────────

@Controller('test-contract')
class StubController {
  @Get('success')
  successResponse() {
    return { id: 'abc-123', label: 'Test item' };
  }

  @Get('success-array')
  successArray() {
    return [
      { id: '1', label: 'Item 1' },
      { id: '2', label: 'Item 2' },
    ];
  }

  @Get('success-null')
  successNull() {
    return null;
  }

  @Post('success-created')
  @HttpCode(HttpStatus.CREATED)
  successCreated() {
    return { id: 'new-001', label: 'Created item' };
  }

  @Post('validate')
  @HttpCode(HttpStatus.CREATED)
  validateBody(@Body() _dto: CreateItemDto) {
    return { ok: true };
  }

  @Get('error-not-found')
  errorNotFound() {
    throw new NotFoundException('Resource not found');
  }

  @Get('error-forbidden')
  errorForbidden() {
    throw new ForbiddenException('Access denied');
  }

  @Get('error-unauthorized')
  errorUnauthorized() {
    throw new UnauthorizedException('Authentication required');
  }

  @Get('error-domain')
  errorDomain() {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'Grades are locked for this assessment',
      { assessmentId: 'assessment-xyz', lockedBy: 'principal' },
    );
  }

  @Get('error-domain-quota')
  errorDomainQuota() {
    throw new DomainException(
      ErrorCode.QUOTA_STUDENTS_LIMIT,
      'Student quota exceeded for your plan',
    );
  }

  @Get('error-500')
  error500() {
    throw new HttpException(
      'Internal server error',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }

  @Get('already-formatted')
  alreadyFormatted() {
    // If a controller already returns { success: true, data: ... }, the
    // interceptor should pass it through without double-wrapping
    return { success: true, data: { id: 'passthrough-001' } };
  }
}

// ── Test suite ─────────────────────────────────────────────────────────────

describe('Response format contract (ResponseInterceptor + HttpExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StubController],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    }).compile();

    app = module.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) =>
          new BadRequestException({
            message: 'Validation failed',
            errors: errors.map((e) => ({
              field: e.property,
              constraints: e.constraints,
            })),
          }),
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // ── 1. Successful responses ────────────────────────────────────────────

  describe('successful responses always match { success: true, data: ..., meta? }', () => {
    it('object response is wrapped in success envelope', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/success')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({ id: 'abc-123', label: 'Test item' });
      expect(res.body.error).toBeUndefined();
    });

    it('array response reports page count without claiming a total', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/success-array')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta).toBeDefined();
      expect(res.body.meta.count).toBe(2);
      expect(res.body.meta.total).toBeUndefined();
    });

    it('null response is normalised to { success: true, data: null }', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/success-null')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeNull();
    });

    it('meta.timestamp is always present in success responses', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/success')
        .expect(200);

      expect(res.body.meta).toBeDefined();
      expect(typeof res.body.meta.timestamp).toBe('string');
      // Verify it parses as a valid date
      expect(isNaN(Date.parse(res.body.meta.timestamp))).toBe(false);
    });

    it('201 Created response includes message field', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/success-created')
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({ id: 'new-001' });
      expect(typeof res.body.message).toBe('string');
    });

    it('already-formatted responses (success: true in payload) are not double-wrapped', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/already-formatted')
        .expect(200);

      // The interceptor detects `success` key and passes through unchanged
      expect(res.body.success).toBe(true);
      // Should NOT be { success: true, data: { success: true, data: ... } }
      expect(res.body.data?.success).toBeUndefined();
    });
  });

  // ── 2. Error responses ─────────────────────────────────────────────────

  describe('error responses always match { success: false, error: { code, message } }', () => {
    it('404 NotFoundException produces standard error envelope', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-not-found')
        .expect(404);

      expect(res.body).toMatchObject({
        success: false,
        data: null,
        error: {
          code: expect.any(String),
          message: expect.any(String),
        },
      });
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('403 ForbiddenException produces standard error envelope', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-forbidden')
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(typeof res.body.error.message).toBe('string');
    });

    it('401 UnauthorizedException produces standard error envelope', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-unauthorized')
        .expect(401);

      expect(res.body.success).toBe(false);
      // Feature 41 FR-006: a bare 401 carries the registered sign-in code.
      expect(res.body.error.code).toBe('AUTH.SESSION.REQUIRED');
    });

    it('error responses include meta.timestamp and meta.path', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-not-found')
        .expect(404);

      expect(res.body.meta).toBeDefined();
      expect(typeof res.body.meta.timestamp).toBe('string');
      expect(typeof res.body.meta.path).toBe('string');
      expect(res.body.meta.path).toContain('/test-contract/error-not-found');
    });

    it('error responses do not include a data field with user data', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-not-found')
        .expect(404);

      // data must be null for errors — never contain partial response objects
      expect(res.body.data).toBeNull();
    });

    it('success field is strictly false (not falsy) in error responses', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-not-found')
        .expect(404);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 3. Domain exception error codes ───────────────────────────────────

  describe('DomainException error codes flow through to error.code', () => {
    it('DomainException carries the structured error code (GRADE.LOCKED)', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-domain')
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ErrorCode.GRADE_LOCKED);
      expect(res.body.error.message).toBe(
        'Grades are locked for this assessment',
      );
    });

    it('DomainException details are included in the error response', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-domain')
        .expect(403);

      expect(res.body.error.details).toBeDefined();
      expect(res.body.error.details).toMatchObject({
        assessmentId: 'assessment-xyz',
        lockedBy: 'principal',
      });
    });

    it('DomainException without details does not include details field', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-domain-quota')
        .expect(403);

      expect(res.body.error.code).toBe(ErrorCode.QUOTA_STUDENTS_LIMIT);
      // details is optional — either absent or null
      if ('details' in res.body.error) {
        expect(res.body.error.details).toBeFalsy();
      }
    });

    it('HTTP status code is driven by the domain error code (GRADE_LOCKED → 403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-domain')
        .expect(403); // Verified by .expect(403) above

      expect(res.status).toBe(403);
    });
  });

  // ── 4. Validation error format ─────────────────────────────────────────

  describe('validation errors include field-level details', () => {
    it('returns 400 with error.errors when DTO validation fails', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/validate')
        .send({ name: 123, email: 'not-an-email', quantity: -5 })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION.FAILED');
      expect(res.body.error.message).toBe('Validation failed');
    });

    it('validation error includes errors object with field-level constraints', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/validate')
        .send({ name: 'Valid Name', email: 'not-an-email', quantity: 5 })
        .expect(400);

      // Only the invalid field is reported, with its constraint and code.
      expect(res.body.error.errors).toEqual({
        fields: [
          {
            field: 'email',
            constraints: { isEmail: 'email must be an email' },
          },
        ],
      });
      expect(res.body.error.fields).toEqual([
        { path: 'email', code: 'VALIDATION.FIELD_INVALID' },
      ]);
    });

    it('completely empty body produces 400 with validation error code', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/validate')
        .send({})
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION.FAILED');
    });

    it('valid payload produces 201 with success envelope (no false positive)', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/validate')
        .send({ name: 'Alice', email: 'alice@example.com', quantity: 5 })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.error).toBeUndefined();
    });

    it('forbidden extra fields (forbidNonWhitelisted) trigger 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/test-contract/validate')
        .send({
          name: 'Alice',
          email: 'alice@example.com',
          quantity: 5,
          unknownField: 'injected',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 5. Cross-cutting envelope invariants ─────────────────────────────

  describe('envelope invariants hold across all response types', () => {
    const successRoutes = [
      { method: 'get', path: '/test-contract/success' },
      { method: 'get', path: '/test-contract/success-array' },
      { method: 'get', path: '/test-contract/success-null' },
    ];

    const errorRoutes = [
      { method: 'get', path: '/test-contract/error-not-found', status: 404 },
      { method: 'get', path: '/test-contract/error-forbidden', status: 403 },
      { method: 'get', path: '/test-contract/error-unauthorized', status: 401 },
    ];

    it.each(successRoutes)(
      'success response at $method $path has success:true and no error key',
      async ({ method, path }) => {
        const res = await (
          request(app.getHttpServer()) as Record<string, CallableFunction>
        )[method](path);
        expect(res.body.success).toBe(true);
        expect(res.body.error).toBeUndefined();
      },
    );

    it.each(errorRoutes)(
      'error response at $method $path ($status) has success:false and error object',
      async ({ method, path, status }) => {
        const res = await (
          request(app.getHttpServer()) as Record<string, CallableFunction>
        )[method](path);
        expect(res.status).toBe(status);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toBeDefined();
        expect(typeof res.body.error.code).toBe('string');
        expect(typeof res.body.error.message).toBe('string');
      },
    );

    it('HTTP 500 is formatted correctly (does not expose raw stack trace)', async () => {
      const res = await request(app.getHttpServer())
        .get('/test-contract/error-500')
        .expect(500);

      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
      // No raw stack should ever be in the error response
      expect(JSON.stringify(res.body)).not.toContain('at Object.<anonymous>');
      expect(JSON.stringify(res.body)).not.toContain('node_modules');
    });
  });
});

// ── Feature 40 D4: semantic status values, never colours ───────────────────

@Controller('test-ux-semantics')
class UxSemanticsStubController {
  @Get('attendance-summary')
  attendanceSummary() {
    // A handler that (wrongly) leaks theme values next to its semantics.
    return {
      class_id: 'class-7b',
      status: 'SUBMITTED',
      status_colour: '#2E7D32',
      chart: {
        title: 'Attendance this week',
        series: [
          {
            label: 'Present',
            value: 41,
            status: 'PRESENT',
            statusColor: 'rgb(46 125 50)',
          },
          {
            label: 'Absent',
            value: 6,
            status: 'ABSENT',
            status_hex: '#C62828',
          },
          { label: 'Late', value: 3, status: 'orange' },
        ],
      },
    };
  }

  @Get('reconcile')
  reconcile() {
    throw new DomainException(
      ErrorCode.UX_RECONCILE_REQUIRED,
      'The payment result is not known yet',
    );
  }
}

// Feature 40 D4 anchor, rows FR-001, FR-018, US-40.1 (BP-UX-ACCESSIBILITY-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UxSemanticsStubController],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects', async () => {
    const res = await request(app.getHttpServer())
      .get('/test-ux-semantics/attendance-summary')
      .expect(200);

    // The served envelope carries no colour-only status meaning anywhere.
    expect(statusColourViolations(res.body)).toEqual([]);
    expect(JSON.stringify(res.body)).not.toMatch(/#[0-9a-f]{6}|rgb\(/i);

    // Every chart point keeps a text label, a number and a semantic status, so
    // its meaning survives without the chart (screen reader, table view,
    // colour removed). A colour that stood in for a status is removed rather
    // than delivered as chart-only meaning.
    expect(res.body.data).toEqual({
      class_id: 'class-7b',
      status: 'SUBMITTED',
      chart: {
        title: 'Attendance this week',
        series: [
          { label: 'Present', value: 41, status: 'PRESENT' },
          { label: 'Absent', value: 6, status: 'ABSENT' },
          { label: 'Late', value: 3 },
        ],
      },
    });
    for (const point of res.body.data.chart.series) {
      expect(typeof point.label).toBe('string');
      expect(point.label.trim()).not.toBe('');
      expect(Number.isFinite(point.value)).toBe(true);
    }

    // Error envelopes are semantic too: a typed code, a user key and a next
    // action; no colour or severity swatch for the client to depend on.
    const err = await request(app.getHttpServer())
      .get('/test-ux-semantics/reconcile')
      .expect(409);
    expect(err.body.error).toMatchObject({
      code: 'UX.OUTCOME.RECONCILE_REQUIRED',
      user_key: 'errors.ux.outcome.reconcile_required',
      next_action: 'CHECK_STATUS',
    });
    expect(statusColourViolations(err.body)).toEqual([]);
  });
});
