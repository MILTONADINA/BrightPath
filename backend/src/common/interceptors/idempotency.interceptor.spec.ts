import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of, lastValueFrom, throwError } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;

  const mockExecutionContext = (
    method: string,
    headers: Record<string, string> = {},
  ): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ method, headers }),
      }),
    }) as unknown as ExecutionContext;

  const mockCallHandler = (response: unknown): CallHandler => ({
    handle: () => of(response),
  });

  beforeEach(() => {
    interceptor = new IdempotencyInterceptor();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('when request has no idempotency key', () => {
    it('should pass through to handler', async () => {
      const ctx = mockExecutionContext('POST', {});
      const handler = mockCallHandler({ id: 1 });

      const result = await lastValueFrom(interceptor.intercept(ctx, handler));
      expect(result).toEqual({ id: 1 });
    });
  });

  describe('when request method is GET (non-mutation)', () => {
    it('should pass through even with idempotency key', async () => {
      const ctx = mockExecutionContext('GET', {
        'x-idempotency-key': 'key-123',
      });
      const handler = mockCallHandler({ data: 'get-response' });

      const result = await lastValueFrom(interceptor.intercept(ctx, handler));
      expect(result).toEqual({ data: 'get-response' });
    });
  });

  describe('when request is a mutation with idempotency key', () => {
    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
      'should execute handler and cache result for %s',
      async (method) => {
        const ctx = mockExecutionContext(method, {
          'x-idempotency-key': `key-${method}`,
        });
        const handler = mockCallHandler({ created: true });

        const result = await lastValueFrom(interceptor.intercept(ctx, handler));
        expect(result).toEqual({ created: true });
      },
    );

    it('should return cached response on second call with same key', async () => {
      const key = 'duplicate-key';
      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': key,
      });

      // First call
      const handler1 = mockCallHandler({ id: 'first-response' });
      const result1 = await lastValueFrom(interceptor.intercept(ctx, handler1));
      expect(result1).toEqual({ id: 'first-response' });

      // Second call with same key — handler should NOT be called
      const handleSpy = jest
        .fn()
        .mockReturnValue(of({ id: 'second-response' }));
      const handler2: CallHandler = { handle: handleSpy };
      const result2 = await lastValueFrom(interceptor.intercept(ctx, handler2));

      expect(result2).toEqual({ id: 'first-response' });
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('should allow different keys to execute separately', async () => {
      const ctx1 = mockExecutionContext('POST', {
        'x-idempotency-key': 'key-a',
      });
      const ctx2 = mockExecutionContext('POST', {
        'x-idempotency-key': 'key-b',
      });

      const result1 = await lastValueFrom(
        interceptor.intercept(ctx1, mockCallHandler({ key: 'a' })),
      );
      const result2 = await lastValueFrom(
        interceptor.intercept(ctx2, mockCallHandler({ key: 'b' })),
      );

      expect(result1).toEqual({ key: 'a' });
      expect(result2).toEqual({ key: 'b' });
    });
  });

  describe('cache expiry / cleanup', () => {
    it('should not return expired entries', async () => {
      const key = 'expired-key';
      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': key,
      });

      // First call
      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ old: true })),
      );

      // Simulate TTL expiry by manipulating the internal cache
      const cacheMap = (interceptor as any).cache as Map<
        string,
        { response: unknown; timestamp: number }
      >;
      const entry = cacheMap.get(key)!;
      entry.timestamp = Date.now() - 25 * 60 * 60 * 1000; // 25 hours ago

      // Second call — should execute handler because entry is expired
      const handler2 = mockCallHandler({ fresh: true });
      const result = await lastValueFrom(interceptor.intercept(ctx, handler2));
      expect(result).toEqual({ fresh: true });
    });

    it('should clean up expired entries after each execution', async () => {
      const cacheMap = (interceptor as any).cache as Map<
        string,
        { response: unknown; timestamp: number }
      >;

      // Manually add an expired entry
      cacheMap.set('stale', {
        response: {},
        timestamp: Date.now() - 25 * 60 * 60 * 1000,
      });

      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': 'trigger-cleanup',
      });
      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );

      expect(cacheMap.has('stale')).toBe(false);
      expect(cacheMap.has('trigger-cleanup')).toBe(true);
    });
  });
});
