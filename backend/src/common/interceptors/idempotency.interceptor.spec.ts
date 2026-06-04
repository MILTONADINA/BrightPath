import {
  ConflictException,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { of, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;

  const create = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const prisma = {
    idempotency_keys: { create, findFirst, update },
  } as unknown as PrismaService;

  const P2002 = Object.assign(new Error('unique'), { code: 'P2002' });
  const future = () => new Date(Date.now() + 60_000);
  const past = () => new Date(Date.now() - 60_000);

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

  // Let the fire-and-forget complete() microtask settle before asserting.
  const flush = () => new Promise((r) => setImmediate(r));

  beforeEach(() => {
    jest.clearAllMocks();
    create.mockResolvedValue({}); // default: reservation wins
    update.mockResolvedValue({});
    findFirst.mockResolvedValue(null);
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
      expect(create).not.toHaveBeenCalled();
    });

    it('passes through for non-mutation methods even with a key', async () => {
      const ctx = mockExecutionContext('GET', { 'x-idempotency-key': 'k1' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ data: 'g' })),
      );
      expect(result).toEqual({ data: 'g' });
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe('mutation with idempotency key', () => {
    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
      'reserves, runs the handler, and persists the result for %s',
      async (method) => {
        const ctx = mockExecutionContext(method, {
          'x-idempotency-key': `key-${method}`,
        });
        const result = await lastValueFrom(
          interceptor.intercept(ctx, mockCallHandler({ created: true })),
        );
        await flush();
        expect(result).toEqual({ created: true });
        // Reservation insert (atomic lock) with the pending sentinel.
        const reserveArg = create.mock.calls[0][0];
        expect(reserveArg.data).toMatchObject({
          key: `key-${method}`,
          method,
          path: '/api/v1/things',
          response: { __idempotencyPending: true },
        });
        // Completion update stores the real response.
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { key: `key-${method}` },
            data: expect.objectContaining({ response: { created: true } }),
          }),
        );
      },
    );

    it('returns the cached response and skips the handler when already completed', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: { id: 'first' },
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'second' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'dup' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toEqual({ id: 'first' });
      expect(handleSpy).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it('throws 409 when a concurrent request holds the reservation', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: { __idempotencyPending: true },
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'x' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'busy' });

      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('takes over an expired reservation and runs the handler', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: { __idempotencyPending: true },
        expires_at: past(),
      });
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'old' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      await flush();

      expect(result).toEqual({ ok: true });
      // First update = takeover reservation, second = completion.
      expect(update).toHaveBeenCalled();
    });

    it('treats a completed null response as a hit (does not re-run)', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({ response: null, expires_at: future() });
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
      const completeCall = update.mock.calls.find(
        (c) => c[0].data?.response === Prisma.DbNull,
      );
      expect(completeCall).toBeDefined();
    });
  });

  describe('fail-open resilience', () => {
    it('runs the handler when the reservation insert throws a non-unique error', async () => {
      create.mockRejectedValueOnce(new Error('db down'));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'e' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      expect(result).toEqual({ ok: true });
    });

    it('runs the handler when inspecting the existing key throws', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockRejectedValueOnce(new Error('inspect fail'));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'i' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      expect(result).toEqual({ ok: true });
    });

    it('still returns the response when the completion update throws', async () => {
      update.mockRejectedValueOnce(new Error('store fail'));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 's' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      await flush();
      expect(result).toEqual({ ok: true });
    });
  });
});
