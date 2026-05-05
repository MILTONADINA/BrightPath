import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from './supabase.guard';
import { IS_PUBLIC_KEY } from './public.decorator';

describe('SupabaseGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: SupabaseGuard;
  let baseCanActivate: jest.Mock;

  const ctx = (): ExecutionContext =>
    ({
      getHandler: jest.fn().mockReturnValue(() => undefined),
      getClass: jest.fn().mockReturnValue(class {}),
      switchToHttp: jest.fn(),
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

    it('returns true when authentication succeeds', async () => {
      baseCanActivate.mockResolvedValue(true);
      const result = await guard.canActivate(ctx());
      expect(result).toBe(true);
      expect(baseCanActivate).toHaveBeenCalledTimes(1);
    });

    it('returns true even when authentication throws (allows anon)', async () => {
      baseCanActivate.mockRejectedValue(new Error('No token'));
      const result = await guard.canActivate(ctx());
      expect(result).toBe(true);
    });

    it('returns true when authentication returns false', async () => {
      baseCanActivate.mockResolvedValue(false);
      const result = await guard.canActivate(ctx());
      // Public routes never block — even an explicit `false` returns true
      expect(result).toBe(true);
    });

    it('always invokes the inherited canActivate so request.user is populated when possible', async () => {
      baseCanActivate.mockResolvedValue(true);
      await guard.canActivate(ctx());
      expect(baseCanActivate).toHaveBeenCalled();
    });
  });
});
