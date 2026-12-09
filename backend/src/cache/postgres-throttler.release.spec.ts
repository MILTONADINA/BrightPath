/**
 * INV-SEC-123: the give-back path of the login budgets over the REAL
 * PostgresThrottlerStorage. A successful sign-in releases every key it
 * charged, each against the exact identifier and window its increment landed
 * in; a failed release is the same stable 503 as a failed increment.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { firstValueFrom, of, throwError } from 'rxjs';
import { LoginBudgetGuard } from '../common/session-custody/login-budget.guard';
import { LoginBudgetReleaseInterceptor } from '../common/session-custody/login-budget-release.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { PostgresThrottlerStorage } from './postgres-throttler.storage';

const ENV: Record<string, string> = {
  NODE_ENV: 'test',
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
};

interface Stmt {
  strings?: readonly string[];
  values: unknown[];
}

function realStorage(failRelease = false) {
  const increments: Stmt[] = [];
  const releases: Stmt[] = [];
  const prisma = {
    $queryRaw: (sql: Stmt) => {
      // Reads (familiar-address marker, previous bucket) are not charges.
      if (!(sql.strings ?? []).join('').includes('limiter_lock')) {
        return Promise.resolve([]);
      }
      increments.push(sql);
      return Promise.resolve([{ count: 1, blocked_until: null }]);
    },
    $executeRaw: (sql: Stmt) => {
      // The best-effort reaper also uses $executeRaw; only count the give-back.
      const isGiveBack = (sql.strings ?? [])
        .join('')
        .includes('UPDATE public.rate_limit');
      if (!isGiveBack) return Promise.resolve(0);
      if (failRelease) return Promise.reject(new Error('db down'));
      releases.push(sql);
      return Promise.resolve(1);
    },
  };
  return {
    storage: new PostgresThrottlerStorage(prisma as unknown as PrismaService),
    increments,
    releases,
  };
}

describe('INV-SEC-123 give-back over the real throttler storage', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    Object.assign(process.env, ENV);
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('release targets the same identifier and window_start as the increment, and a failure is a 503', async () => {
    const { storage, increments, releases } = realStorage();
    const record = await storage.increment(
      'k',
      60_000,
      5,
      60_000,
      'login-budget',
    );
    await storage.release('k', 60_000, 'login-budget', record.windowStart);
    expect(releases).toHaveLength(1);
    // Statement values: identifier, window_start (increment: id, id, window...).
    expect(releases[0].values).toEqual([
      'thr:login-budget:k',
      record.windowStart,
    ]);
    expect(increments[0].values).toContain('thr:login-budget:k');
    expect(increments[0].values).toContain(record.windowStart);

    const failing = realStorage(true);
    await expect(
      failing.storage.release('k', 60_000, 'login-budget'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('a successful sign-in releases each of the four keys it charged', async () => {
    const { storage, increments, releases } = realStorage();
    const req = {
      route: { path: '/api/v1/auth/web-session/login' },
      body: { email: 'owner@school.test' },
      ip: '198.51.100.20',
    };
    const res = { setHeader: () => undefined };
    const context = new ExecutionContextHost([req, res]);
    await new LoginBudgetGuard(storage).canActivate(context);
    expect(increments).toHaveLength(4);
    await firstValueFrom(
      new LoginBudgetReleaseInterceptor(storage).intercept(context, {
        handle: () => of('ok'),
      }),
    );
    expect(releases).toHaveLength(4);
    const charged = increments.map((s) => s.values[0]);
    expect(releases.map((s) => s.values[0]).sort()).toEqual(
      [...charged].sort(),
    );
  });

  it('a wrong password (handler throws) leaves every charge in place', async () => {
    const { storage, releases } = realStorage();
    const req = {
      route: { path: '/api/v1/auth/web-session/login' },
      body: { email: 'owner@school.test' },
      ip: '198.51.100.20',
    };
    const context = new ExecutionContextHost([
      req,
      { setHeader: () => undefined },
    ]);
    await new LoginBudgetGuard(storage).canActivate(context);
    await expect(
      firstValueFrom(
        new LoginBudgetReleaseInterceptor(storage).intercept(context, {
          handle: () => throwError(() => new Error('401')),
        }),
      ),
    ).rejects.toThrow('401');
    expect(releases).toHaveLength(0);
  });
});
