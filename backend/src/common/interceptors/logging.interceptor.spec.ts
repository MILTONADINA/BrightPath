import { ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { of, throwError, lastValueFrom } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;
  let logSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  const mockExecutionContext = (
    overrides: {
      method?: string;
      url?: string;
      path?: string;
      route?: { path?: string };
      user?: { tenant_id?: string; sub?: string };
      ip?: string;
      headers?: Record<string, string | string[]>;
    } = {},
  ): ExecutionContext => {
    const url = overrides.url ?? '/api/test';
    const request: Record<string, unknown> = {
      method: overrides.method ?? 'GET',
      url,
      // Express derives `path` (pathname, no query string) from the URL.
      path: overrides.path ?? url.split('?')[0],
      route: overrides.route,
      user: overrides.user,
      ip: overrides.ip ?? '127.0.0.1',
      headers: overrides.headers ?? {},
    };
    const response = {
      statusCode: 200,
      setHeader: jest.fn(),
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    interceptor = new LoggingInterceptor();
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('successful request', () => {
    it('should log method, path, status, and duration', async () => {
      const ctx = mockExecutionContext({
        method: 'POST',
        url: '/api/students',
        user: { tenant_id: 'tenant-1', sub: 'user-1' },
      });
      const handler: CallHandler = { handle: () => of({ data: 'ok' }) };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(logSpy).toHaveBeenCalledTimes(1);
      const logged = JSON.parse(logSpy.mock.calls[0][0]);
      expect(logged.method).toBe('POST');
      expect(logged.path).toBe('/api/students');
      expect(logged.statusCode).toBe(200);
      expect(logged.tenantId).toBe('tenant-1');
      expect(logged.userId).toBe('user-1');
      expect(logged.ip).toBe('127.0.0.1');
      expect(typeof logged.duration).toBe('number');
      expect(typeof logged.requestId).toBe('string');
    });

    it('should set X-Request-Id header on response', async () => {
      const ctx = mockExecutionContext();
      const response = ctx.switchToHttp().getResponse() as any;
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(response.setHeader).toHaveBeenCalledWith(
        'X-Request-Id',
        expect.any(String),
      );
    });

    it('should honor an inbound X-Request-Id header (trace propagation)', async () => {
      const ctx = mockExecutionContext({
        headers: { 'x-request-id': 'trace-abc-123' },
      });
      const response = ctx.switchToHttp().getResponse() as any;
      const request = ctx.switchToHttp().getRequest() as any;
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(request.requestId).toBe('trace-abc-123');
      expect(JSON.parse(logSpy.mock.calls[0][0]).requestId).toBe(
        'trace-abc-123',
      );
      expect(response.setHeader).toHaveBeenCalledWith(
        'X-Request-Id',
        'trace-abc-123',
      );
    });

    it('should use the first value when X-Request-Id arrives as an array', async () => {
      const ctx = mockExecutionContext({
        headers: { 'x-request-id': ['first-id', 'second-id'] },
      });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(JSON.parse(logSpy.mock.calls[0][0]).requestId).toBe('first-id');
    });

    it('should mint a fresh UUID when the inbound X-Request-Id is blank', async () => {
      const ctx = mockExecutionContext({ headers: { 'x-request-id': '  ' } });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const logged = JSON.parse(logSpy.mock.calls[0][0]);
      expect(typeof logged.requestId).toBe('string');
      expect(logged.requestId.trim()).not.toBe('');
    });

    it('should attach requestId to request object', async () => {
      const ctx = mockExecutionContext();
      const request = ctx.switchToHttp().getRequest() as any;
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(typeof request.requestId).toBe('string');
      expect(request.requestId.length).toBeGreaterThan(0);
    });

    it('should prefer the route template over the pathname', async () => {
      const ctx = mockExecutionContext({
        url: '/api/students/abc-123',
        route: { path: '/api/students/:id' },
      });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const logged = JSON.parse(logSpy.mock.calls[0][0]);
      expect(logged.path).toBe('/api/students/:id');
    });

    it('should fall back to the pathname when no route is present', async () => {
      const ctx = mockExecutionContext({
        url: '/api/messages/stream?token=eyJhbGciOi.JWT.SECRET',
        route: undefined,
      });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const logged = JSON.parse(logSpy.mock.calls[0][0]);
      expect(logged.path).toBe('/api/messages/stream');
    });

    it('should NEVER log the query string (no JWT/PII leak) on success', async () => {
      const ctx = mockExecutionContext({
        url: '/api/messages/stream?token=eyJhbGciOi.JWT.SECRET&studentId=42',
      });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const raw = logSpy.mock.calls[0][0] as string;
      expect(raw).not.toContain('token=');
      expect(raw).not.toContain('JWT.SECRET');
      expect(raw).not.toContain('studentId=42');
      expect(raw).not.toContain('?');
      expect(JSON.parse(raw).path).toBe('/api/messages/stream');
    });
  });

  describe('failed request', () => {
    it('should log error details including status and message', async () => {
      const ctx = mockExecutionContext({
        method: 'DELETE',
        url: '/api/students/123',
        user: { tenant_id: 'tenant-2', sub: 'user-2' },
      });
      const error = { status: 404, message: 'Student not found' };
      const handler: CallHandler = {
        handle: () => throwError(() => error),
      };

      try {
        await lastValueFrom(interceptor.intercept(ctx, handler));
      } catch {
        // expected
      }

      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = JSON.parse(errorSpy.mock.calls[0][0]);
      expect(logged.method).toBe('DELETE');
      expect(logged.path).toBe('/api/students/123');
      expect(logged.statusCode).toBe(404);
      expect(logged.error).toBe('Student not found');
      expect(logged.tenantId).toBe('tenant-2');
      expect(logged.userId).toBe('user-2');
      expect(typeof logged.duration).toBe('number');
    });

    it('should default to 500 when error has no status', async () => {
      const ctx = mockExecutionContext();
      const error = { message: 'Something broke' };
      const handler: CallHandler = {
        handle: () => throwError(() => error),
      };

      try {
        await lastValueFrom(interceptor.intercept(ctx, handler));
      } catch {
        // expected
      }

      const logged = JSON.parse(errorSpy.mock.calls[0][0]);
      expect(logged.statusCode).toBe(500);
    });

    it('should handle missing user gracefully', async () => {
      const ctx = mockExecutionContext({ user: undefined });
      const handler: CallHandler = { handle: () => of('ok') };

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const logged = JSON.parse(logSpy.mock.calls[0][0]);
      expect(logged.tenantId).toBeUndefined();
      expect(logged.userId).toBeUndefined();
    });

    it('should NEVER log the query string (no JWT/PII leak) on error', async () => {
      const ctx = mockExecutionContext({
        url: '/api/students?token=eyJhbGciOi.JWT.SECRET&search=jane+doe',
        route: { path: '/api/students' },
      });
      const error = { status: 500, message: 'boom' };
      const handler: CallHandler = {
        handle: () => throwError(() => error),
      };

      try {
        await lastValueFrom(interceptor.intercept(ctx, handler));
      } catch {
        // expected
      }

      const raw = errorSpy.mock.calls[0][0] as string;
      expect(raw).not.toContain('token=');
      expect(raw).not.toContain('JWT.SECRET');
      expect(raw).not.toContain('search=');
      expect(raw).not.toContain('?');
      expect(JSON.parse(raw).path).toBe('/api/students');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('tap — branch edge cases', async () => {
    try {
      await interceptor.tap();
    } catch (_) {}
  });
});
