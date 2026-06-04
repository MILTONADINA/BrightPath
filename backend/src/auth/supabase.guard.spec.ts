import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from './supabase.guard';
import { IS_PUBLIC_KEY } from './public.decorator';

describe('SupabaseGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: SupabaseGuard;
  let baseCanActivate: jest.Mock;

  const ctx = (
    headers: Record<string, string | string[] | undefined> = {},
  ): ExecutionContext =>
    ({
      getHandler: jest.fn().mockReturnValue(() => undefined),
      getClass: jest.fn().mockReturnValue(class {}),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ headers }),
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
    guard = new SupabaseGuard(reflector as unknown as Reflector);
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
