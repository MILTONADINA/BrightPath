/**
 * Test-only: the REAL sign-in guard chain, in application order, over
 * in-memory twins of the durable stores (the SQL itself is not executed).
 *
 *   ReleasePreGateThrottlerGuard -> LoginBudgetGuard -> PasswordLoginBudgetGuard
 *     -> AbuseBudgetGuard(auth.login) -> handler -> LoginBudgetReleaseInterceptor
 *
 * The twins model what matters to these proofs: fixed windows on the wall
 * clock (so tests use long windows), an absolute block once a counter passes
 * its limit, the true time left on a counter, and give-backs floored at zero.
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { firstValueFrom, of } from 'rxjs';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { AbuseBudgetGuard } from '../abuse-budget/abuse-budget.guard';
import { AbuseBudget } from '../abuse-budget/abuse-budget.decorator';
import { AUTH_LOGIN_BUDGET } from '../abuse-budget/abuse-budget-routes.helper';
import { AbuseBudgetService } from '../abuse-budget/abuse-budget.service';
import { ABUSE_BUDGET_CONFIG } from '../abuse-budget/abuse-budget.config';
import { budgetCounterStore } from '../abuse-budget/abuse-budget.spec-helper';
import { PasswordLoginBudgetGuard } from '../../auth-ceremonies/password-login-budget.guard';
import { PASSWORD_BUDGET_ENV } from '../../auth-ceremonies/password-login.fixtures.spec-helper';
import { ReleasePreGateThrottlerGuard } from '../guards/release-pregate-throttler.guard';
import { LoginBudgetGuard } from './login-budget.guard';
import { LoginBudgetReleaseInterceptor } from './login-budget-release.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import type { Prisma, control_plane_audit_facts } from '@prisma/client';
import {
  prismaSqlDouble,
  prismaPromise,
} from '../testing/prisma-sql.spec-helper';

interface Row {
  count: number;
  expiresAt: number;
  blockedUntil: number;
}

/** ThrottlerStorage twin: fixed windows, absolute block, true time left, release. */
export class MemoryThrottlerStorage implements ThrottlerStorage {
  readonly rows = new Map<string, Row>();

  increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): Promise<{
    windowStart: number;
    totalHits: number;
    timeToExpire: number;
    isBlocked: boolean;
    timeToBlockExpire: number;
  }> {
    const now = Date.now();
    const windowStart = Math.floor(now / ttl);
    const id = `${key}|${windowStart}`;
    const blockId = `${key}|block`;
    const block = this.rows.get(blockId);
    const timeToExpire = Math.ceil(((windowStart + 1) * ttl - now) / 1000);
    if (block && block.blockedUntil > now) {
      return Promise.resolve({
        windowStart,
        totalHits: limit + 1,
        timeToExpire,
        isBlocked: true,
        timeToBlockExpire: Math.ceil((block.blockedUntil - now) / 1000),
      });
    }
    const row = this.rows.get(id) ?? {
      count: 0,
      expiresAt: (windowStart + 1) * ttl,
      blockedUntil: 0,
    };
    row.count += 1;
    this.rows.set(id, row);
    let isBlocked = false;
    let timeToBlockExpire = 0;
    if (row.count > limit) {
      const until = now + (blockDuration > 0 ? blockDuration : ttl);
      this.rows.set(blockId, {
        count: 0,
        expiresAt: until,
        blockedUntil: until,
      });
      isBlocked = true;
      timeToBlockExpire = Math.ceil((until - now) / 1000);
    }
    return Promise.resolve({
      windowStart,
      totalHits: row.count,
      timeToExpire,
      isBlocked,
      timeToBlockExpire,
    });
  }

  /** Count of the window `offset` windows from the current one. */
  peek(key: string, ttl: number, _name: string, offset = 0): Promise<number> {
    const row = this.rows.get(
      `${key}|${Math.floor(Date.now() / ttl) + offset}`,
    );
    return Promise.resolve(row?.count ?? 0);
  }

  private readonly markers = new Map<string, number>();

  setMarker(key: string, ttlMs: number, _name: string): Promise<void> {
    this.markers.set(key, Date.now() + ttlMs);
    return Promise.resolve();
  }

  hasMarker(key: string, _name: string): Promise<boolean> {
    return Promise.resolve((this.markers.get(key) ?? 0) > Date.now());
  }

  get markerKeys(): string[] {
    return [...this.markers.keys()];
  }

  clearWindows(key: string, ttl: number, _name: string): Promise<void> {
    const w = Math.floor(Date.now() / ttl);
    for (const offset of [0, -1]) {
      const row = this.rows.get(`${key}|${w + offset}`);
      if (row) row.count = 0;
    }
    return Promise.resolve();
  }

  release(
    key: string,
    ttl: number,
    _name: string,
    windowStart?: number,
  ): Promise<void> {
    const id = `${key}|${windowStart ?? Math.floor(Date.now() / ttl)}`;
    const row = this.rows.get(id);
    if (row) row.count = Math.max(0, row.count - 1);
    return Promise.resolve();
  }
}

/** auth_abuse_budgets twin: reads the statement text to tell charge from give-back. */
export function memoryAbuseBudgetPrisma(): PrismaService {
  const rows = new Map<string, number>();
  return prismaSqlDouble(
    (sql) => {
      const key = String(sql.values[0]);
      const windowSeconds = Number(sql.values[2]);
      const windowMs = windowSeconds * 1000;
      const start = Math.floor(Date.now() / windowMs) * windowMs;
      const id = `${key}|${start}`;
      const n = (rows.get(id) ?? 0) + 1;
      rows.set(id, n);
      const left = Math.max(
        1,
        Math.ceil((start + windowMs - Date.now()) / 1000),
      );
      return [
        { count: n, window_start: new Date(start), retry_after_seconds: left },
      ];
    },
    (sql) => {
      const key = String(sql.values[0]);
      const start = sql.values[1];
      if (!(start instanceof Date)) throw new Error('Missing budget window');
      const id = `${key}|${start.getTime()}`;
      const n = rows.get(id) ?? 0;
      if (n > 1) rows.set(id, n - 1);
      else rows.delete(id);
      return 1;
    },
  );
}

class LoginRoute {
  @AbuseBudget(AUTH_LOGIN_BUDGET)
  login(): void {
    return undefined;
  }
}

const loginHandler = Object.getOwnPropertyDescriptor(
  LoginRoute.prototype,
  'login',
)?.value as () => void;

export interface ChainAnswer {
  admitted: boolean;
  by?: string;
  status?: number;
  retryAfter?: string;
}

/** Builds the chain; env must already hold the budget variables. */
export function loginChain(
  options: {
    pregate?: boolean;
    only?: readonly string[];
    signals?: ProductionSignalService;
    prisma?: {
      control_plane_audit_facts: {
        create(
          args: Prisma.control_plane_audit_factsCreateArgs,
        ): Promise<Pick<control_plane_audit_facts, 'id'>>;
      };
    };
  } = {},
) {
  const storage = new MemoryThrottlerStorage();
  const prisma = memoryAbuseBudgetPrisma();
  const counters = budgetCounterStore();
  const abuse = new AbuseBudgetService(
    counters.prisma,
    new ProductionSignalService(),
    ABUSE_BUDGET_CONFIG,
  );
  const factsPrisma = new PrismaService();
  jest
    .spyOn(factsPrisma.profiles, 'findMany')
    .mockImplementation(() => prismaPromise(() => Promise.resolve([])));
  const facts = options.prisma?.control_plane_audit_facts;
  jest
    .spyOn(factsPrisma.control_plane_audit_facts, 'create')
    .mockImplementation((args) =>
      prismaPromise(async () => {
        if (!facts) throw new Error('No audit-fact store configured');
        const written = await facts.create(args);
        return {
          id: written.id,
          action: args.data.action,
          resource_type: args.data.resource_type,
          outcome_code: args.data.outcome_code,
          actor_id: null,
          resource_id: null,
          details: {},
          created_at: new Date(),
        };
      }),
    );
  const guards: Array<
    readonly [string, { canActivate(c: ExecutionContext): unknown }]
  > = [
    ...(options.pregate
      ? ([['pregate', new ReleasePreGateThrottlerGuard(storage)]] as const)
      : []),
    [
      'login-budget',
      new LoginBudgetGuard(
        storage,
        options.signals,
        facts ? factsPrisma : undefined,
      ),
    ],
    [
      'password-login-budget',
      new PasswordLoginBudgetGuard(prisma, options.signals),
    ],
    ['abuse-budget', new AbuseBudgetGuard(new Reflector(), abuse)],
  ];
  const interceptor = new LoginBudgetReleaseInterceptor(storage);
  const active = options.only
    ? guards.filter(([name]) => options.only?.includes(name))
    : guards;

  /** One sign-in request; `success` models the provider accepting the password. */
  async function attempt(
    ip: string,
    email: string,
    success = false,
  ): Promise<ChainAnswer> {
    const headers: Record<string, string> = {};
    const req = {
      route: { path: '/api/v1/auth/web-session/login' },
      method: 'POST',
      path: '/api/v1/auth/web-session/login',
      body: { email, password: 'never-logged' },
      ip,
      socket: { remoteAddress: ip },
    };
    const res = { setHeader: (n: string, v: string) => void (headers[n] = v) };
    const context = new ExecutionContextHost(
      [req, res],
      LoginRoute,
      loginHandler,
    );
    for (const [name, guard] of active) {
      try {
        await guard.canActivate(context);
      } catch (error) {
        const e = error as { getStatus?: () => number };
        return {
          admitted: false,
          by: name,
          status: e.getStatus?.() ?? 500,
          retryAfter: headers['Retry-After'],
        };
      }
    }
    if (success) {
      const next: CallHandler = { handle: () => of('signed-in') };
      await firstValueFrom(interceptor.intercept(context, next));
    }
    return { admitted: true };
  }
  return { attempt, storage };
}

/** The planning values of the layer-1 and layer-2 budgets, as env. */
export const CHAIN_ENV: Record<string, string> = {
  ...PASSWORD_BUDGET_ENV,
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
};
