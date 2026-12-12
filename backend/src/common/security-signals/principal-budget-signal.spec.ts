/**
 * SEC-073 (round 1b AE-02) / INV-SEC-124: a refusal by the principal-wide
 * request ceiling answers the registered 429 with Retry-After AND leaves one
 * tenant-scoped security event without identifiers in its text or metadata.
 * Real AppThrottlerGuard, real EnumerationSignalFilter, in-memory counters.
 */
import * as jwt from 'jsonwebtoken';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getStorageToken, ThrottlerException } from '@nestjs/throttler';
import { MemoryThrottlerStorage } from '../session-custody/login-chain.spec-helper';
import { AppThrottlerGuard } from '../guards/app-throttler.guard';
import { throttlerTiers } from '../guards/throttler-tiers.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EnumerationSignalFilter,
  EnumerationSignalInterceptor,
} from './enumeration-signal.interceptor';
import {
  markPrincipalBudgetRefusal,
  PRINCIPAL_BUDGET_EVENT_TYPE,
  PrincipalBudgetException,
} from './principal-budget-signal.helper';
import { requestSnapshotReads } from '../../auth/request-snapshot-prisma.spec-helper';

const SECRET = 'test-jwt-secret';
const URL_ = 'https://proj.supabase.co';
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const PRINCIPAL_A = '00000000-0000-4000-8000-0000000000b1';
const PRINCIPAL_B = '00000000-0000-4000-8000-0000000000b2';
const TARGET_TENANT = '00000000-0000-4000-8000-0000000000a2';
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

/** Real filter and interceptor wired by Nest over a Prisma provider override. */
async function buildFilter(
  prismaDouble: object,
  storage: MemoryThrottlerStorage,
): Promise<EnumerationSignalFilter> {
  const module = await Test.createTestingModule({
    providers: [
      EnumerationSignalInterceptor,
      EnumerationSignalFilter,
      { provide: getStorageToken(), useValue: storage },
      { provide: PrismaService, useValue: prismaDouble },
    ],
  }).compile();
  return module.get(EnumerationSignalFilter);
}

describe('SEC-073 principal budget refusal leaves a security event (INV-SEC-124)', () => {
  const saved = { ...process.env };
  const created: Array<{ data: Record<string, unknown> }> = [];
  let storage: MemoryThrottlerStorage;
  let guard: AppThrottlerGuard;
  let filter: EnumerationSignalFilter;
  let lookups: number;

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    process.env.SUPABASE_URL = URL_;
    process.env.THROTTLE_PRINCIPAL_AGGREGATE = '40';
    process.env.THROTTLE_SHORT = '1000';
    process.env.THROTTLE_MEDIUM = '1000';
    process.env.THROTTLE_LONG = '1000';
    created.length = 0;
    lookups = 0;
    jest
      .spyOn(Date, 'now')
      .mockImplementation(() => Date.UTC(2026, 11, 11, 10, 0, 1));
    storage = new MemoryThrottlerStorage();
    guard = new AppThrottlerGuard(
      { throttlers: throttlerTiers(process.env) },
      storage,
      new Reflector(),
    );
    // The tenant comes from the request's REAL authorization snapshot, built
    // from these reads; its profile read is counted (one per window).
    const reads = requestSnapshotReads({ tenantId: TENANT });
    filter = await buildFilter(
      {
        ...reads,
        profiles: {
          findUnique: (...args: unknown[]) => {
            lookups += 1;
            return reads.profiles.findUnique(...args);
          },
        },
        security_audit_events: {
          create: (args: { data: Record<string, unknown> }) => {
            created.push(args);
            return Promise.resolve({});
          },
        },
      },
      storage,
    );
  });
  afterEach(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  async function hit(sub: string, route: (typeof ROUTES)[number]) {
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
      await guard.canActivate(context);
      return { status: 200, headers, req, error: undefined };
    } catch (error) {
      const status = (error as { getStatus?: () => number }).getStatus?.();
      return { status: status ?? 500, headers, req, error: error as Error };
    }
  }

  async function enumerate(sub: string, count: number) {
    const outcomes = [];
    for (let i = 0; i < count; i += 1) {
      const out = await hit(sub, ROUTES[i % 3]);
      if (out.error) await observe(out.req, out.error);
      outcomes.push(out);
    }
    return outcomes;
  }

  function observe(req: object, error: Error) {
    if (!(error instanceof HttpException)) throw error;
    const body = jest.fn();
    const response = {
      status: jest.fn().mockReturnThis(),
      json: body,
      setHeader: jest.fn(),
      header: jest.fn(),
      getHeader: jest.fn(),
    };
    const host = new ExecutionContextHost([req, response, jest.fn()]);
    return filter.catch(error, host);
  }

  it('an enumeration across many ids and routes is refused 429 with Retry-After and records exactly one event', async () => {
    const outcomes = await enumerate(PRINCIPAL_A, 100);
    const refused = outcomes.filter((o) => o.status === 429);
    expect(refused).toHaveLength(60);
    expect(outcomes.slice(0, 40).every((o) => o.status === 200)).toBe(true);
    expect(refused[0].error).toBeInstanceOf(ThrottlerException);
    expect(Number(refused[0].headers['Retry-After'])).toBeGreaterThanOrEqual(1);
    expect(created).toHaveLength(1);
    expect(created[0].data).toMatchObject({
      tenant_id: TENANT,
      user_id: PRINCIPAL_A,
      event_type: PRINCIPAL_BUDGET_EVENT_TYPE,
      assertion_class: 'SERVER_AUTHORITATIVE',
    });
    expect(lookups).toBe(1);
  });

  it('the event text and metadata carry no identifier, token or address', async () => {
    await enumerate(PRINCIPAL_A, 60);
    const { description, metadata } = created[0].data;
    const text = JSON.stringify({ description, metadata });
    expect(text).not.toContain(PRINCIPAL_A);
    expect(text).not.toContain(TENANT);
    expect(text).not.toContain('10.0.0.7');
    expect(text).not.toContain('Bearer');
    expect(text).not.toContain('/x');
  });

  it('a second principal is unaffected and records nothing', async () => {
    await enumerate(PRINCIPAL_A, 60);
    const other = await enumerate(PRINCIPAL_B, 30);
    expect(other.every((o) => o.status === 200)).toBe(true);
    expect(created).toHaveLength(1);
  });

  it('a principal that stays under the ceiling records nothing', async () => {
    await enumerate(PRINCIPAL_A, 40);
    expect(created).toHaveLength(0);
  });

  it('an event write failure never changes the 429 answer', async () => {
    filter = await buildFilter(
      {
        ...requestSnapshotReads({ tenantId: TENANT }),
        profiles: { findUnique: () => Promise.reject(new Error('db down')) },
        security_audit_events: { create: () => Promise.reject(new Error('x')) },
      },
      storage,
    );
    const outcomes = await enumerate(PRINCIPAL_A, 45);
    expect(outcomes.slice(40).every((o) => o.status === 429)).toBe(true);
  });

  // Batch 74 verifier F1: during BFF support impersonation the budget meters
  // the REAL actor (actorSub), while req.user.tenant_id is the TARGET's
  // tenant. The event must never put the actor into the target tenant.
  it('an impersonating support actor is never recorded in the target tenant', async () => {
    const req = {
      method: 'GET',
      path: '/x',
      ip: '10.0.0.7',
      headers: {},
      user: {
        sub: PRINCIPAL_B,
        actorSub: PRINCIPAL_A,
        impersonationSessionId: 'imp-1',
        tenant_id: TARGET_TENANT,
      },
    };
    markPrincipalBudgetRefusal(req, PRINCIPAL_A);
    await observe(req, new PrincipalBudgetException());
    expect(created.filter((r) => r.data.tenant_id === TARGET_TENANT)).toEqual(
      [],
    );
    expect(created.every((r) => r.data.user_id === PRINCIPAL_A)).toBe(true);
  });

  it('control: a principal acting as itself is recorded under its own tenant', async () => {
    const req = {
      method: 'GET',
      path: '/x',
      ip: '10.0.0.7',
      headers: {},
      user: { sub: PRINCIPAL_A, tenant_id: TARGET_TENANT },
    };
    markPrincipalBudgetRefusal(req, PRINCIPAL_A);
    await observe(req, new PrincipalBudgetException());
    expect(created).toHaveLength(1);
    expect(created[0].data).toMatchObject({
      tenant_id: TARGET_TENANT,
      user_id: PRINCIPAL_A,
    });
  });
});
