import { ExecutionContext, CallHandler } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { of, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;

  const findFirst = jest.fn();
  const upsert = jest.fn();
  const prisma = {
    idempotency_keys: { findFirst, upsert },
  } as unknown as PrismaService;

  const mockExecutionContext = (
    method: string,
    headers: Record<string, string> = {},
    path = '/api/v1/things',
  ): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ method, headers, path }),
      }),
    }) as unknown as ExecutionContext;

  const mockCallHandler = (response: unknown): CallHandler => ({
    handle: () => of(response),
  });

  // Let fire-and-forget store() microtasks settle before asserting on upsert.
  const flush = () => new Promise((r) => setImmediate(r));

  beforeEach(() => {
    jest.clearAllMocks();
    findFirst.mockResolvedValue(null); // default: cache miss
    upsert.mockResolvedValue({});
    interceptor = new IdempotencyInterceptor(prisma);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('passthrough (no caching)', () => {
    it('passes through when there is no idempotency key', async () => {
      const ctx = mockExecutionContext('POST', {});
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ id: 1 })),
      );
      expect(result).toEqual({ id: 1 });
      expect(findFirst).not.toHaveBeenCalled();
      expect(upsert).not.toHaveBeenCalled();
    });

    it('passes through for non-mutation methods even with a key', async () => {
      const ctx = mockExecutionContext('GET', { 'x-idempotency-key': 'k1' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ data: 'g' })),
      );
      expect(result).toEqual({ data: 'g' });
      expect(findFirst).not.toHaveBeenCalled();
    });
  });

  describe('mutation with idempotency key', () => {
    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
      'executes the handler and stores the result for %s (cache miss)',
      async (method) => {
        const ctx = mockExecutionContext(method, {
          'x-idempotency-key': `key-${method}`,
        });
        const result = await lastValueFrom(
          interceptor.intercept(ctx, mockCallHandler({ created: true })),
        );
        await flush();
        expect(result).toEqual({ created: true });
        expect(findFirst).toHaveBeenCalledWith({
          where: { key: `key-${method}`, expires_at: { gt: expect.any(Date) } },
          select: { response: true },
        });
        expect(upsert).toHaveBeenCalledTimes(1);
        const arg = upsert.mock.calls[0][0];
        expect(arg.where).toEqual({ key: `key-${method}` });
        expect(arg.create).toMatchObject({
          key: `key-${method}`,
          method,
          path: '/api/v1/things',
          response: { created: true },
        });
        expect(arg.create.expires_at).toBeInstanceOf(Date);
      },
    );

    it('returns the cached response and skips the handler on a hit', async () => {
      findFirst.mockResolvedValueOnce({ response: { id: 'first' } });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'second' }));
      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': 'dup',
      });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toEqual({ id: 'first' });
      expect(handleSpy).not.toHaveBeenCalled();
      expect(upsert).not.toHaveBeenCalled();
    });

    it('treats a stored null response as a hit (does not re-run)', async () => {
      findFirst.mockResolvedValueOnce({ response: null });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'x' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'n' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toBeNull();
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('lets different keys execute independently', async () => {
      const r1 = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext('POST', { 'x-idempotency-key': 'a' }),
          mockCallHandler({ key: 'a' }),
        ),
      );
      const r2 = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext('POST', { 'x-idempotency-key': 'b' }),
          mockCallHandler({ key: 'b' }),
        ),
      );
      expect(r1).toEqual({ key: 'a' });
      expect(r2).toEqual({ key: 'b' });
    });

    it('stores Prisma.DbNull when the handler returns undefined', async () => {
      const ctx = mockExecutionContext('DELETE', {
        'x-idempotency-key': 'void',
      });
      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler(undefined)),
      );
      await flush();
      expect(upsert.mock.calls[0][0].create.response).toBe(Prisma.DbNull);
    });
  });

  describe('fail-open resilience', () => {
    it('executes the handler when the lookup query throws', async () => {
      findFirst.mockRejectedValueOnce(new Error('db down'));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'e' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      expect(result).toEqual({ ok: true });
    });

    it('still returns the response when the store upsert throws', async () => {
      upsert.mockRejectedValueOnce(new Error('store fail'));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 's' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      await flush();
      expect(result).toEqual({ ok: true });
    });
  });
});
