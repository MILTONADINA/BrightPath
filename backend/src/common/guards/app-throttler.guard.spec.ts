// INV-CONTRACT-033 — throttler contract: exact-GET health probes are exempt.
import * as jwt from 'jsonwebtoken';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BFF_COOKIE, BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { AppThrottlerGuard } from './app-throttler.guard';
import { double } from '../../../test/support/test-double';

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

  describe('INV-SEC-027 cookie principal metering', () => {
    const origin = 'https://portal.brightpath.example';
    const crypto = new BffSessionCrypto('v1', [
      {
        id: 'v1',
        handleKey: Buffer.alloc(32, 41),
        encryptionKey: Buffer.alloc(32, 43),
      },
    ]);
    const policy = new BffHttpPolicy(origin, 3600, crypto);

    /** A request the real intake guard can validate: only it can register the
     * private request/principal bridge the tracker trusts. */
    function cookieRequest(handle: string): Record<string, unknown> {
      const headers: Record<string, string> = {
        cookie: `${BFF_COOKIE}=${handle}`,
        origin,
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty',
      };
      return {
        ip: '10.0.0.7',
        method: 'GET',
        headers,
        rawHeaders: Object.entries(headers).flat(),
      };
    }
    async function validate(
      req: Record<string, unknown>,
      principal: Record<string, unknown>,
    ): Promise<void> {
      const intake = new BffRequestIntakeGuard(policy, {
        authenticate: jest.fn().mockResolvedValue(principal),
      } as never);
      const context = double<ExecutionContext>({
        switchToHttp: () => ({
          getRequest: () => req,
          getResponse: () => ({ set: jest.fn() }),
        }),
        getHandler: () => undefined,
        getClass: () => undefined,
      });
      await expect(intake.canActivate(context)).resolves.toBe(true);
    }

    it('keys on the principal the BFF intake validated for this request', async () => {
      const req = cookieRequest(crypto.createHandle().handle);
      await validate(req, { sub: 'cookie-user', tenant_id: 'tenant-a' });
      await expect(getTracker(req)).resolves.toBe('cookie-user');
    });

    it('meters two validated cookie principals behind one shared IP separately', async () => {
      const first = cookieRequest(crypto.createHandle().handle);
      const second = cookieRequest(crypto.createHandle().handle);
      await validate(first, { sub: 'teacher-1' });
      await validate(second, { sub: 'teacher-2' });
      await expect(getTracker(first)).resolves.toBe('teacher-1');
      await expect(getTracker(second)).resolves.toBe('teacher-2');
    });

    it('never trusts a caller-influenced req.user or an unvalidated cookie', async () => {
      const spoofed = {
        ...cookieRequest(crypto.createHandle().handle),
        user: { sub: 'spoofed-user' },
      };
      await expect(getTracker(spoofed)).resolves.toBe('10.0.0.7');
      const replaced = cookieRequest(crypto.createHandle().handle);
      await validate(replaced, { sub: 'cookie-user' });
      replaced.user = { sub: 'swapped-user' };
      await expect(getTracker(replaced)).resolves.toBe('10.0.0.7');
    });

    it('falls back to the IP when a validated principal carries no usable subject', async () => {
      const req = cookieRequest(crypto.createHandle().handle);
      await validate(req, { sub: '' });
      await expect(getTracker(req)).resolves.toBe('10.0.0.7');
    });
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
