// INV-CONTRACT-033 — throttler contract: exact-GET health probes are exempt.
import * as jwt from 'jsonwebtoken';
import { Reflector } from '@nestjs/core';
import { AppThrottlerGuard } from './app-throttler.guard';

/**
 * Finding [4]: AppThrottlerGuard.getTracker must key on the authenticated user
 * (verified JWT `sub`) when a valid bearer is present, falling back to the IP
 * for anonymous traffic — so shared-NAT school routers don't let many devices
 * starve each other's rate-limit budget.
 */
describe('AppThrottlerGuard.getTracker (finding [4])', () => {
  const SECRET = 'test-jwt-secret';
  const SUPABASE_URL = 'https://proj.supabase.co';
  const ISSUER = `${SUPABASE_URL}/auth/v1`;
  const SUB = 'user-uuid-123';

  let guard: AppThrottlerGuard;
  let getTracker: (req: Record<string, unknown>) => Promise<string>;

  const signToken = (payload: Record<string, unknown>): string =>
    jwt.sign(payload, SECRET, {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: ISSUER,
    });

  beforeEach(() => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
    process.env.SUPABASE_URL = SUPABASE_URL;
    // Minimal stubs — getTracker never touches options/storage/reflector.
    guard = new AppThrottlerGuard(
      { throttlers: [] } as never,
      {} as never,
      new Reflector(),
    );
    getTracker = (
      guard as unknown as {
        getTracker: (req: Record<string, unknown>) => Promise<string>;
      }
    ).getTracker.bind(guard);
  });

  afterEach(() => {
    delete process.env.SUPABASE_JWT_SECRET;
    delete process.env.SUPABASE_URL;
  });

  it('keys on the JWT sub when a valid bearer is present', async () => {
    const token = signToken({ sub: SUB, role: 'authenticated' });
    const req = {
      ip: '10.0.0.7',
      headers: { authorization: `Bearer ${token}` },
    };
    await expect(getTracker(req)).resolves.toBe(SUB);
  });

  it('falls back to req.ip for anonymous (no bearer) traffic', async () => {
    const req = { ip: '10.0.0.7', headers: {} };
    await expect(getTracker(req)).resolves.toBe('10.0.0.7');
  });

  it('falls back to req.ip when the bearer token is invalid', async () => {
    const req = {
      ip: '10.0.0.7',
      headers: { authorization: 'Bearer not-a-real-token' },
    };
    await expect(getTracker(req)).resolves.toBe('10.0.0.7');
  });

  it('never treats a query-string token as authentication', async () => {
    const token = signToken({ sub: SUB, role: 'authenticated' });
    await expect(
      getTracker({
        ip: '203.0.113.10',
        path: '/api/v1/events',
        headers: {},
        query: { token },
      }),
    ).resolves.toBe('203.0.113.10');
  });
});

describe('AppThrottlerGuard health throttling', () => {
  let guard: AppThrottlerGuard;
  let parentCanActivate: jest.SpyInstance;

  const contextFor = (method: string, path: string) => ({
    switchToHttp: () => ({ getRequest: () => ({ method, path }) }),
  });

  beforeEach(() => {
    guard = new AppThrottlerGuard(
      { throttlers: [] } as never,
      {} as never,
      new Reflector(),
    );
    parentCanActivate = jest
      .spyOn(Object.getPrototypeOf(AppThrottlerGuard.prototype), 'canActivate')
      .mockResolvedValue(false);
  });

  afterEach(() => {
    parentCanActivate.mockRestore();
  });

  it.each(['/health', '/api/health', '/api/v1/health'])(
    'exempts GET %s from throttling',
    async (path) => {
      await expect(
        guard.canActivate(contextFor('GET', path) as never),
      ).resolves.toBe(true);
      expect(parentCanActivate).not.toHaveBeenCalled();
    },
  );

  it('exempts GET /health?x=1 when only url (with query) is present', async () => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', url: '/health?x=1' }),
      }),
    };
    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(parentCanActivate).not.toHaveBeenCalled();
  });

  it('keeps GET /healthz?x throttled when only url is present', async () => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', url: '/healthz?x' }),
      }),
    };
    await expect(guard.canActivate(context as never)).resolves.toBe(false);
    expect(parentCanActivate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['POST', '/health'],
    ['GET', '/healthz'],
    ['GET', '/health/x'],
  ])('keeps %s %s throttled', async (method, path) => {
    await expect(
      guard.canActivate(contextFor(method, path) as never),
    ).resolves.toBe(false);
    expect(parentCanActivate).toHaveBeenCalledTimes(1);
  });
});
