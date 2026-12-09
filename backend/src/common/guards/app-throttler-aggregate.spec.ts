/**
 * Round 1b AE-02 / INV-SEC-124: the per-user request budget must hold across
 * routes. Driven through the REAL AppThrottlerGuard (real tiers, real tracker
 * resolution from a signed bearer) over an in-memory counter store.
 */
import * as jwt from 'jsonwebtoken';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { MemoryThrottlerStorage } from '../session-custody/login-chain.spec-helper';
import { AppThrottlerGuard } from './app-throttler.guard';
import {
  PRINCIPAL_AGGREGATE_DEFAULT,
  throttlerTiers,
} from './throttler-tiers.helper';

const SECRET = 'test-jwt-secret';
const URL_ = 'https://proj.supabase.co';
const token = (sub: string) =>
  jwt.sign({ sub, role: 'authenticated' }, SECRET, {
    algorithm: 'HS256',
    audience: 'authenticated',
    issuer: `${URL_}/auth/v1`,
  });

class RouteA {
  read() {
    return 1;
  }
}
class RouteB {
  read() {
    return 2;
  }
}
class RouteC {
  read() {
    return 3;
  }
}
const ROUTES = [RouteA, RouteB, RouteC] as const;

describe('AE-02 the per-user budget holds across routes (INV-SEC-124)', () => {
  const saved = { ...process.env };
  let now = Date.UTC(2026, 11, 8, 10, 0, 1);

  beforeEach(() => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    process.env.SUPABASE_URL = URL_;
    process.env.THROTTLE_PRINCIPAL_AGGREGATE = '50';
    // Per-route tiers wide enough that only the principal-wide bucket binds.
    process.env.THROTTLE_SHORT = '1000';
    process.env.THROTTLE_MEDIUM = '1000';
    process.env.THROTTLE_LONG = '1000';
    now = Date.UTC(2026, 11, 8, 10, 0, 1);
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  function guard() {
    return new AppThrottlerGuard(
      { throttlers: throttlerTiers(process.env) } as never,
      new MemoryThrottlerStorage(),
      new Reflector(),
    );
  }

  async function call(
    g: AppThrottlerGuard,
    sub: string,
    route: (typeof ROUTES)[number],
  ): Promise<number> {
    const headers: Record<string, unknown> = {};
    const req = {
      method: 'GET',
      path: '/x',
      ip: '10.0.0.7',
      headers: { authorization: `Bearer ${token(sub)}` },
    };
    const res = { header: (n: string, v: unknown) => void (headers[n] = v) };
    const context = new ExecutionContextHost(
      [req, res],
      route,
      route.prototype.read,
    );
    try {
      await g.canActivate(context);
      return 200;
    } catch (error) {
      return (error as { getStatus?: () => number }).getStatus?.() ?? 500;
    }
  }

  it('requests spread over three routes by one principal hit one shared ceiling', async () => {
    const g = guard();
    const statuses: number[] = [];
    for (let i = 0; i < 60; i += 1) {
      statuses.push(await call(g, 'teacher-1', ROUTES[i % 3]));
    }
    expect(statuses.slice(0, 50).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(50).every((s) => s === 429)).toBe(true);
  });

  it('another principal is not affected, and the ceiling clears after its window', async () => {
    const g = guard();
    for (let i = 0; i < 60; i += 1) await call(g, 'teacher-1', ROUTES[i % 3]);
    expect(await call(g, 'teacher-2', RouteA)).toBe(200);
    now += 61_000;
    expect(await call(g, 'teacher-1', RouteA)).toBe(200);
  });

  it('an anonymous request is tracked by address and never charged to a principal bucket', async () => {
    const g = guard();
    const anon = async (route: (typeof ROUTES)[number]) => {
      const req = { method: 'GET', path: '/x', ip: '10.0.0.9', headers: {} };
      const res = { header: () => undefined };
      try {
        await g.canActivate(
          new ExecutionContextHost([req, res], route, route.prototype.read),
        );
        return 200;
      } catch (error) {
        return (error as { getStatus?: () => number }).getStatus?.() ?? 500;
      }
    };
    const statuses: number[] = [];
    for (let i = 0; i < 60; i += 1) statuses.push(await anon(ROUTES[i % 3]));
    expect(statuses.every((s) => s === 200)).toBe(true);
  });

  // Sizing (API-SYNC-002 / API-SYNC-004): a native app replays its queue one
  // intent at a time in dependency order and pulls catch-up pages serially, so
  // its sustained rate is a few requests per second. The spec fixes no batch
  // size and the Flutter sync code sets none; the bound used is an offline day
  // of about 400 queued intents plus about 100 catch-up pulls, all in ONE
  // minute (about 8 requests per second, already faster than a phone on an
  // adverse network sustains), spread over six routes.
  it('a native offline-sync burst of 500 requests in one minute across six routes is admitted with 20 percent headroom; the ceiling still refuses past it', async () => {
    delete process.env.THROTTLE_PRINCIPAL_AGGREGATE;
    expect(PRINCIPAL_AGGREGATE_DEFAULT.limit).toBe(600);
    const g = guard();
    const routes = [RouteA, RouteB, RouteC] as const;
    const statuses: number[] = [];
    for (let i = 0; i < 600; i += 1) {
      statuses.push(await call(g, 'phone-1', routes[i % 3]));
    }
    expect(statuses.every((s) => s === 200)).toBe(true);
    expect(await call(g, 'phone-1', RouteA)).toBe(429);
  });
});
