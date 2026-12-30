import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from './supabase.guard';
import { IS_PUBLIC_KEY } from './public.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('SupabaseGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: SupabaseGuard;
  let baseCanActivate: jest.Mock;

  const ctx = (
    headers: Record<string, string | string[] | undefined> = {},
    user?: { sub?: string; userId?: string; tenant_id?: string },
  ): ExecutionContext =>
    ({
      getHandler: jest.fn().mockReturnValue(() => undefined),
      getClass: jest.fn().mockReturnValue(class {}),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ headers, user }),
        getResponse: jest.fn(),
        getNext: jest.fn(),
      }),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      getType: jest.fn(),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    // FR-011 archive admission: no lifecycle transition => tenant not archived.
    const lifecycle = {
      tenant_lifecycle_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    guard = new SupabaseGuard(
      reflector as unknown as Reflector,
      lifecycle as never,
    );
    // Replace the inherited canActivate (from AuthGuard('jwt')) at the
    // SupabaseGuard parent prototype level so super.canActivate() inside
    // the guard's body picks up our mock.
    baseCanActivate = jest.fn();
    const supabaseProto = Object.getPrototypeOf(guard); // SupabaseGuard.prototype
    const passportProto = Object.getPrototypeOf(supabaseProto); // AuthGuard('jwt').prototype
    Object.defineProperty(passportProto, 'canActivate', {
      value: baseCanActivate,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('non-public routes', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(false);
    });

    it('delegates to the underlying jwt strategy and returns its result', async () => {
      baseCanActivate.mockResolvedValue(true);
      const result = await guard.canActivate(ctx());
      expect(result).toBe(true);
      expect(baseCanActivate).toHaveBeenCalledTimes(1);
    });

    it('forwards rejections from the underlying jwt strategy (auth fails)', async () => {
      baseCanActivate.mockRejectedValue(new Error('Unauthorized'));
      await expect(guard.canActivate(ctx())).rejects.toThrow('Unauthorized');
    });

    it('returns false when the underlying jwt strategy returns false', async () => {
      baseCanActivate.mockResolvedValue(false);
      const result = await guard.canActivate(ctx());
      expect(result).toBe(false);
    });

    it('reads the IS_PUBLIC_KEY metadata via reflector', async () => {
      baseCanActivate.mockResolvedValue(true);
      const c = ctx();
      await guard.canActivate(c);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [
        c.getHandler(),
        c.getClass(),
      ]);
    });
  });

  describe('sync replay identity binding', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(false);
      baseCanActivate.mockResolvedValue(true);
    });

    it('returns 403 when the durable queue owner differs from JWT.sub', async () => {
      const result = guard.canActivate(
        ctx({ 'x-sync-user-id': 'user-a' }, { sub: 'user-b' }),
      );

      await expect(result).rejects.toBeInstanceOf(DomainException);
      await expect(result).rejects.toMatchObject({
        status: 403,
        code: ErrorCode.SYNC_USER_CONTEXT_MISMATCH,
      });
    });

    it('accepts the queue owner when it matches JWT.sub', async () => {
      await expect(
        guard.canActivate(
          ctx({ 'x-sync-user-id': 'user-a' }, { sub: 'user-a' }),
        ),
      ).resolves.toBe(true);
    });

    it('returns a distinct 403 when the queued tenant differs from the JWT tenant', async () => {
      const result = guard.canActivate(
        ctx(
          { 'x-tenant-id': 'tenant-a' },
          { sub: 'user-a', tenant_id: 'tenant-b' },
        ),
      );

      await expect(result).rejects.toBeInstanceOf(DomainException);
      await expect(result).rejects.toMatchObject({
        status: 403,
        code: 'SYNC.TENANT_CONTEXT.MISMATCH',
      });
    });

    it('accepts the queued tenant when it matches the JWT tenant', async () => {
      await expect(
        guard.canActivate(
          ctx(
            { 'x-tenant-id': 'tenant-a' },
            { sub: 'user-a', tenant_id: 'tenant-a' },
          ),
        ),
      ).resolves.toBe(true);
    });

    it('rejects a queued tenant when the authenticated user has no tenant', async () => {
      await expect(
        guard.canActivate(
          ctx({ 'x-tenant-id': 'tenant-a' }, { sub: 'user-a' }),
        ),
      ).rejects.toMatchObject({
        status: 403,
        code: 'SYNC.TENANT_CONTEXT.MISMATCH',
      });
    });

    it('fails closed on duplicate queued-tenant headers', async () => {
      await expect(
        guard.canActivate(
          ctx(
            { 'x-tenant-id': ['tenant-a', 'tenant-b'] },
            { sub: 'user-a', tenant_id: 'tenant-a' },
          ),
        ),
      ).rejects.toMatchObject({
        status: 403,
        code: 'SYNC.TENANT_CONTEXT.MISMATCH',
      });
    });

    it('keeps older clients compatible when they omit the optional header', async () => {
      await expect(guard.canActivate(ctx({}, { sub: 'user-a' }))).resolves.toBe(
        true,
      );
    });

    it('fails closed on duplicate queue-owner headers', async () => {
      await expect(
        guard.canActivate(
          ctx({ 'x-sync-user-id': ['user-a', 'user-b'] }, { sub: 'user-a' }),
        ),
      ).rejects.toMatchObject({
        status: 403,
        code: ErrorCode.SYNC_USER_CONTEXT_MISMATCH,
      });
    });

    it('fails closed on an empty queue-owner header', async () => {
      await expect(
        guard.canActivate(ctx({ 'x-sync-user-id': '' }, { sub: 'user-a' })),
      ).rejects.toMatchObject({
        status: 403,
        code: ErrorCode.SYNC_USER_CONTEXT_MISMATCH,
      });
    });

    it('also binds authenticated @Public requests that supply a token', async () => {
      reflector.getAllAndOverride.mockReturnValue(true);

      await expect(
        guard.canActivate(
          ctx(
            {
              authorization: 'Bearer valid.jwt.token',
              'x-sync-user-id': 'user-a',
            },
            { sub: 'user-b' },
          ),
        ),
      ).rejects.toMatchObject({
        status: 403,
        code: ErrorCode.SYNC_USER_CONTEXT_MISMATCH,
      });
    });
  });

  describe('public routes', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(true);
    });

    it('allows anonymous access without invoking auth when no Authorization header is present', async () => {
      const result = await guard.canActivate(ctx());
      expect(result).toBe(true);
      // No token supplied → don't even attempt to authenticate.
      expect(baseCanActivate).not.toHaveBeenCalled();
    });

    it('treats a blank Authorization header as no credentials (anonymous)', async () => {
      const result = await guard.canActivate(ctx({ authorization: '   ' }));
      expect(result).toBe(true);
      expect(baseCanActivate).not.toHaveBeenCalled();
    });

    it('validates a supplied token and returns true when it is valid', async () => {
      baseCanActivate.mockResolvedValue(true);
      const result = await guard.canActivate(
        ctx({ authorization: 'Bearer valid.jwt.token' }),
      );
      expect(result).toBe(true);
      expect(baseCanActivate).toHaveBeenCalledTimes(1);
    });

    it('rejects a present-but-invalid token instead of silently allowing anon', async () => {
      // Fail-closed: a supplied but invalid/expired token must NOT be
      // swallowed and accepted as anonymous.
      baseCanActivate.mockRejectedValue(new Error('Unauthorized'));
      await expect(
        guard.canActivate(ctx({ authorization: 'Bearer bad.token' })),
      ).rejects.toThrow('Unauthorized');
    });

    it('propagates a falsy result from the strategy when a token is supplied', async () => {
      baseCanActivate.mockResolvedValue(false);
      const result = await guard.canActivate(
        ctx({ authorization: 'Bearer some.token' }),
      );
      // When a token is present we defer to the strategy's verdict rather
      // than unconditionally returning true.
      expect(result).toBe(false);
    });
  });
});
