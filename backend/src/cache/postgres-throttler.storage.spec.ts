import { Prisma } from '@prisma/client';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PostgresThrottlerStorage } from './postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { LoginBudgetGuard } from '../common/session-custody/login-budget.guard';
import {
  cteConflictAssignments,
  cteSelectValues,
  cteWhereTokens,
  evalPredicate,
  mutateSql,
  SqlEnv,
} from '../../test/support/sql-fake';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { reapExpiredThrottleRows } from './postgres-throttler.queries';

const HOUR = 60 * 60 * 1000;
/** The reap is fire-and-forget and now spans three statements; let it settle. */
const flushReap = () => new Promise<void>((r) => setImmediate(r));
const ADMITTED_REPLAY_ENV = {
  [API_REPLAY_WINDOW_ENV]: String(24 * HOUR),
  [API_REPLAY_RETENTION_ENV]: String(48 * HOUR),
};

/**
 * INV-VERIFY-023 — the block threshold is `WHERE hit.count > ${limit}` inside
 * the `new_block` CTE (postgres-throttler.queries.ts), and NOTHING in the
 * TypeScript layer re-checks it: PostgresThrottlerStorage derives `isBlocked`
 * purely from the `blocked_until` the statement returns, and ThrottlerGuard
 * 429s on that. The only test that exercised the threshold used a fake that
 * substituted a literal (`if (count > 3) …`) for the bound `${limit}`, so
 * `> ${limit} + 10` — ten extra login/OTP attempts before any block row is
 * written — kept the suite green.
 *
 * The table below stores rows and nothing else: the active-block predicate,
 * the hit guard, the ON CONFLICT merge, the block threshold and the block
 * expiry are all EVALUATED from the statement the subject built.
 */
interface RateLimitRow {
  identifier: string;
  window_start: number;
  count: number;
  expires_at: Date;
}

function fakeRateLimitTable(
  mutate: (sql: Prisma.Sql) => Prisma.Sql = (sql) => sql,
) {
  const rows: RateLimitRow[] = [];
  const find = (identifier: unknown, windowStart: unknown) =>
    rows.find(
      (r) => r.identifier === identifier && r.window_start === windowStart,
    );

  const run = (raw: Prisma.Sql) => {
    const sql = mutate(raw);
    const now = new Date();
    const env = (columns: Record<string, unknown> = {}): SqlEnv => ({
      columns,
      now,
    });
    const rowEnv = (r: RateLimitRow) =>
      env({
        'rl.identifier': r.identifier,
        'rl.window_start': r.window_start,
        'rl.count': r.count,
        'rl.expires_at': r.expires_at,
      });

    // active_block: an absolute block survives the fixed-window rollover.
    const activeBlock = cteWhereTokens(sql, 'active_block');
    const blockedRow = rows.find((r) => evalPredicate(activeBlock, rowEnv(r)));
    const blockedUntil = blockedRow
      ? (cteSelectValues(sql, 'active_block', rowEnv(blockedRow))[0] as Date)
      : null;

    // hit: only counted while no block stands.
    const counts = evalPredicate(cteWhereTokens(sql, 'hit'), {
      ...env(),
      exists: { active_block: blockedUntil !== null },
    });
    let hitCount: number | null = null;
    if (counts) {
      const [identifier, windowStart, count, expiresAt] = cteSelectValues(
        sql,
        'hit',
        env(),
      );
      const existing = find(identifier, windowStart);
      if (existing) {
        Object.assign(
          existing,
          cteConflictAssignments(
            sql,
            'hit',
            env({
              'public.rate_limit.count': existing.count,
              'public.rate_limit.expires_at': existing.expires_at,
              'EXCLUDED.count': count,
              'EXCLUDED.expires_at': expiresAt,
            }),
          ),
        );
        hitCount = existing.count;
      } else {
        rows.push({
          identifier: identifier as string,
          window_start: windowStart as number,
          count: count as number,
          expires_at: expiresAt as Date,
        });
        hitCount = count as number;
      }
    }

    // new_block: THE threshold. Its WHERE and its expiry both come from SQL.
    let newBlockUntil: Date | null = null;
    if (
      hitCount !== null &&
      evalPredicate(
        cteWhereTokens(sql, 'new_block'),
        env({ 'hit.count': hitCount }),
      )
    ) {
      const [identifier, windowStart, count, expiresAt] = cteSelectValues(
        sql,
        'new_block',
        env(),
      );
      const existing = find(identifier, windowStart);
      if (existing) {
        Object.assign(
          existing,
          cteConflictAssignments(
            sql,
            'new_block',
            env({
              'public.rate_limit.count': existing.count,
              'public.rate_limit.expires_at': existing.expires_at,
              'EXCLUDED.count': count,
              'EXCLUDED.expires_at': expiresAt,
            }),
          ),
        );
        newBlockUntil = existing.expires_at;
      } else {
        rows.push({
          identifier: identifier as string,
          window_start: windowStart as number,
          count: count as number,
          expires_at: expiresAt as Date,
        });
        newBlockUntil = expiresAt as Date;
      }
    }

    // Final SELECT (plumbing only): COALESCE(hit.count, ${limit + 1}) and the
    // first non-null of active_block / new_block.
    const values = sql.values as unknown[];
    return [
      {
        count: hitCount ?? (values[values.length - 1] as number),
        blocked_until: blockedUntil ?? newBlockUntil ?? null,
      },
    ];
  };

  return { rows, run };
}

describe('PostgresThrottlerStorage', () => {
  let storage: PostgresThrottlerStorage;
  let queryRaw: jest.Mock;
  let executeRaw: jest.Mock;

  const savedEnv = {
    [API_REPLAY_WINDOW_ENV]: process.env[API_REPLAY_WINDOW_ENV],
    [API_REPLAY_RETENTION_ENV]: process.env[API_REPLAY_RETENTION_ENV],
  };
  afterEach(() => {
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  beforeEach(() => {
    Object.assign(process.env, ADMITTED_REPLAY_ENV);
    queryRaw = jest.fn();
    executeRaw = jest.fn().mockResolvedValue(0);
    storage = new PostgresThrottlerStorage({
      $queryRaw: queryRaw,
      $executeRaw: executeRaw,
    } as unknown as PrismaService);
  });

  it('records a hit and reports not-blocked while under the limit', async () => {
    queryRaw.mockResolvedValue([{ count: 3, blocked_until: null }]);
    const rec = await storage.increment('1.2.3.4', 60000, 120, 0, 'long');
    expect(rec.totalHits).toBe(3);
    expect(rec.isBlocked).toBe(false);
    expect(rec.timeToBlockExpire).toBe(0);
    expect(rec.timeToExpire).toBeGreaterThan(0);
    // namespaced + atomic upsert against the rate_limit table
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('reports blocked once the count exceeds the limit', async () => {
    queryRaw.mockResolvedValue([
      { count: 6, blocked_until: new Date(Date.now() + 1000) },
    ]);
    const rec = await storage.increment('1.2.3.4', 1000, 5, 0, 'short');
    expect(rec.totalHits).toBe(6);
    expect(rec.isBlocked).toBe(true);
    expect(rec.timeToBlockExpire).toBeGreaterThan(0);
  });

  it('uses blockDuration for timeToBlockExpire when provided', async () => {
    queryRaw.mockResolvedValue([
      { count: 200, blocked_until: new Date(Date.now() + 30000) },
    ]);
    const rec = await storage.increment('k', 1000, 5, 30000, 'short');
    expect(rec.isBlocked).toBe(true);
    expect(rec.timeToBlockExpire).toBeGreaterThanOrEqual(30);
  });

  it('surfaces a distinct storage error for a non-sensitive bucket', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    await expect(
      storage.increment('k', 60000, 120, 0, 'long'),
    ).rejects.toMatchObject({
      response: { code: 'THROTTLE_STORAGE_UNAVAILABLE' },
    });
  });

  it('does not fabricate zero hits for the global one-second short tier', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    await expect(
      storage.increment('k', 1000, 5, 0, 'short'),
    ).rejects.toMatchObject({
      response: { code: 'THROTTLE_STORAGE_UNAVAILABLE' },
    });
  });

  it('does not disguise an auth/OTP storage outage as genuine quota exhaustion', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    await expect(
      storage.increment('k', 60000, 3, 0, 'short'),
    ).rejects.toMatchObject({
      response: { code: 'THROTTLE_STORAGE_UNAVAILABLE' },
    });
  });

  it('isolates counters per throttler tier (name in the identifier)', async () => {
    queryRaw.mockResolvedValue([{ count: 1, blocked_until: null }]);
    await storage.increment('same-ip', 1000, 5, 0, 'short');
    await storage.increment('same-ip', 60000, 120, 0, 'long');
    const id1 = queryRaw.mock.calls[0][0].values?.[0];
    const id2 = queryRaw.mock.calls[1][0].values?.[0];
    expect(id1).toContain('thr:short:');
    expect(id2).toContain('thr:long:');
    expect(id1).not.toEqual(id2);
  });

  it('SEC-008 / INV-SEC-080: permits the specified 60+60 boundary burst, then refuses per-window excess', async () => {
    // SECURITY_SPEC §1.2 explicitly permits twice the address allowance across
    // a fixed calendar boundary. Exercise that burst through the real guard
    // and storage; only the table is doubled, using the statement's predicates.
    const settings = {
      AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
      AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
      AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
      AUTH_BUDGET_ADDRESS_MEASUREMENT_ID: 'LB-34-sec-008-test',
    };
    const saved = Object.fromEntries(
      Object.keys(settings).map((name) => [name, process.env[name]]),
    );
    Object.assign(process.env, settings);
    jest.useFakeTimers().setSystemTime(new Date('2026-08-17T10:00:59.900Z'));
    const table = fakeRateLimitTable();
    // Increments run on the table twin; the read-only statements of the
    // familiar-address and rolling-ceiling reads find nothing (no marker, an
    // empty previous bucket), which is what a first-time stranger sees.
    queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(
        sql.strings.join('').includes('limiter_lock') ? table.run(sql) : [],
      ),
    );
    const guard = new LoginBudgetGuard(storage);
    const setHeader = jest.fn();
    const attempt = (index: number) =>
      guard.canActivate(
        new ExecutionContextHost([
          {
            route: { path: '/api/v1/auth/web-session/login' },
            body: { email: `staff-${index}@school.test` },
            ip: '198.51.100.8',
          },
          { setHeader },
        ]),
      );

    try {
      for (let i = 0; i < 60; i += 1) {
        await expect(attempt(i)).resolves.toBe(true);
      }
      jest.setSystemTime(new Date('2026-08-17T10:01:00.100Z'));
      for (let i = 60; i < 120; i += 1) {
        await expect(attempt(i)).resolves.toBe(true);
      }
      await expect(attempt(120)).rejects.toMatchObject({
        response: { code: ErrorCode.AUTH_RATE_LIMITED },
      });
      expect(setHeader).toHaveBeenCalledWith('Retry-After', '60');
      expect(
        table.rows
          .filter((row) => row.identifier.includes(':addr:'))
          .map((row) => row.count),
      ).toEqual([60, 61, 61]);
    } finally {
      jest.useRealTimers();
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  it('enforces an absolute block after the fixed window rolls over', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-17T10:59:59.900Z'));
    const table = fakeRateLimitTable();
    queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(table.run(sql)),
    );

    // limit 3: the first three requests of the hour are under it.
    for (let i = 0; i < 3; i += 1) {
      await expect(
        storage.increment('contact-ip', 3_600_000, 3, 3_600_000, 'long'),
      ).resolves.toMatchObject({ isBlocked: false });
    }
    const blocked = await storage.increment(
      'contact-ip',
      3_600_000,
      3,
      3_600_000,
      'long',
    );
    expect(blocked.isBlocked).toBe(true);
    expect(blocked.totalHits).toBe(4);
    // The block is a SEPARATE row (window_start 0), so a window rollover
    // cannot erase it.
    expect(
      table.rows.find((r) => r.identifier.endsWith(':blocked')),
    ).toMatchObject({ window_start: 0 });

    jest.setSystemTime(new Date('2026-08-17T11:00:00.100Z'));
    const afterBoundary = await storage.increment(
      'contact-ip',
      3_600_000,
      3,
      3_600_000,
      'long',
    );
    expect(afterBoundary.isBlocked).toBe(true);
    expect(afterBoundary.timeToBlockExpire).toBeGreaterThan(3599);
    expect(queryRaw.mock.calls.at(-1)[0].strings.join('')).toContain(
      'active_block',
    );
    jest.useRealTimers();
  });

  it('MUTATION SENTINEL: the threshold is the statement’s bound ${limit}', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-17T10:00:00.000Z'));
    // `WHERE hit.count > ${limit}` → `WHERE hit.count - 10 > ${limit}`, i.e.
    // exactly the `> ${limit} + 10` widening the old fake could not see: ten
    // extra brute-force attempts before any block row is written.
    const widened = fakeRateLimitTable((sql) =>
      mutateSql(sql, /WHERE hit\.count > $/, 'WHERE hit.count - 10 > '),
    );
    queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(widened.run(sql)),
    );

    const verdicts: boolean[] = [];
    for (let i = 0; i < 13; i += 1) {
      const rec = await storage.increment('otp-ip', 3_600_000, 3, 0, 'auth');
      verdicts.push(rec.isBlocked);
    }
    // Under the real statement the 4th attempt is blocked; under the mutant
    // nothing is blocked until the 14th. A suite whose fake owned this
    // decision would report the identical result either way.
    expect(verdicts.slice(0, 13)).toEqual(Array(13).fill(false));
    expect(widened.rows.some((r) => r.identifier.endsWith(':blocked'))).toBe(
      false,
    );

    const honest = fakeRateLimitTable();
    queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(honest.run(sql)),
    );
    const real: boolean[] = [];
    for (let i = 0; i < 5; i += 1) {
      const rec = await storage.increment('otp-ip2', 3_600_000, 3, 0, 'auth');
      real.push(rec.isBlocked);
    }
    expect(real).toEqual([false, false, false, true, true]);
    jest.useRealTimers();
  });

  // Regression: rate_limit / idempotency_keys grew unbounded — nothing in the
  // codebase ever deleted the expired rows both writers stamp expires_at on.
  it('reaps expired rate_limit and idempotency_keys rows on the first hit', async () => {
    queryRaw.mockResolvedValue([{ count: 1, blocked_until: null }]);
    await storage.increment('k', 1000, 5, 0, 'short');
    await flushReap();

    // rate_limit, shared-interceptor idempotency rows, api-replay identities.
    expect(executeRaw).toHaveBeenCalledTimes(3);
    const sql1 = String(executeRaw.mock.calls[0][0].strings.join(''));
    expect(sql1).toContain('DELETE FROM public.rate_limit');
    expect(sql1).toContain('expires_at < now()');
    expect(String(executeRaw.mock.calls[1][0].strings.join(''))).toContain(
      'DELETE FROM public.idempotency_keys',
    );
    const idempotencySql = String(executeRaw.mock.calls[1][0].strings.join(''));
    expect(idempotencySql).toContain('status_code IS NOT NULL');
    expect(idempotencySql).toContain('__idempotencyPending');
    expect(idempotencySql).toContain('__idempotencyIndeterminate');
    // FR-008: never at or before retain_until; api-replay identities excluded.
    expect(idempotencySql).toContain(
      'retain_until IS NOT NULL AND retain_until < now()',
    );
    expect(idempotencySql).toContain('key NOT LIKE');
    expect(executeRaw.mock.calls[1][0].values).toEqual(
      expect.arrayContaining(['api-replay:v1:%', 24 * HOUR]),
    );
    const replaySql = String(executeRaw.mock.calls[2][0].strings.join(''));
    expect(replaySql).toContain("state IN ('COMPLETED', 'RECONCILED')");
    expect(replaySql).toContain('retain_until < now()');
  });

  it.each([
    [
      'retention is not configured',
      { [API_REPLAY_WINDOW_ENV]: String(24 * HOUR) },
    ],
    [
      'retention is not beyond the window',
      {
        [API_REPLAY_WINDOW_ENV]: String(24 * HOUR),
        [API_REPLAY_RETENTION_ENV]: String(24 * HOUR),
      },
    ],
    [
      'the window is below the O-56-1 floor',
      {
        [API_REPLAY_WINDOW_ENV]: String(23 * HOUR),
        [API_REPLAY_RETENTION_ENV]: String(48 * HOUR),
      },
    ],
  ])(
    'FR-008 refuses every idempotency_keys cleanup when %s',
    async (_label, env) => {
      const logger = { warn: jest.fn() };
      await reapExpiredThrottleRows(
        { $executeRaw: executeRaw } as unknown as PrismaService,
        logger as never,
        env,
      );
      const statements = executeRaw.mock.calls.map((c) =>
        String(c[0].strings.join('')),
      );
      expect(statements).toHaveLength(1);
      expect(statements[0]).toContain('DELETE FROM public.rate_limit');
      expect(logger.warn).toHaveBeenCalledWith(
        'Idempotency cleanup refused: replay window not admitted',
      );
    },
  );

  it('FR-008 bounds rows without retain_until by the admitted window (database clock)', async () => {
    const logger = { warn: jest.fn() };
    await reapExpiredThrottleRows(
      { $executeRaw: executeRaw } as unknown as PrismaService,
      logger as never,
      {
        [API_REPLAY_WINDOW_ENV]: String(72 * HOUR),
        [API_REPLAY_RETENTION_ENV]: String(96 * HOUR),
      },
    );
    const legacy = executeRaw.mock.calls[1][0];
    const text = String(legacy.strings.join('?'));
    expect(text).toContain('retain_until IS NULL');
    expect(text).toContain('created_at < now()');
    // last use + window: expires_at (last use + 24h floor) + (72h - 24h).
    expect(legacy.values).toEqual(
      expect.arrayContaining([48 * HOUR, 72 * HOUR]),
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('drains a backlog larger than one reap interval creation volume', async () => {
    const backlog = { rate_limit: 12_500, idempotency_keys: 0 };
    executeRaw.mockImplementation(async (sql) => {
      const statement = sql.strings.join('');
      const table = statement.includes('rate_limit')
        ? 'rate_limit'
        : 'idempotency_keys';
      const deleted = Math.min(5000, backlog[table]);
      backlog[table] -= deleted;
      return deleted;
    });

    await (
      storage as unknown as { reapExpired: () => Promise<void> }
    ).reapExpired();

    expect(backlog.rate_limit).toBe(0);
    const rateDeletes = executeRaw.mock.calls.filter((call) =>
      call[0].strings.join('').includes('rate_limit'),
    );
    expect(rateDeletes).toHaveLength(3);
    expect(rateDeletes[0][0].strings.join('')).toContain(
      'FOR UPDATE SKIP LOCKED',
    );
  });

  it('does not re-sweep on every request (throttled per instance)', async () => {
    queryRaw.mockResolvedValue([{ count: 1, blocked_until: null }]);
    await storage.increment('k', 1000, 5, 0, 'short');
    await storage.increment('k', 1000, 5, 0, 'short');
    await storage.increment('k', 1000, 5, 0, 'short');
    await flushReap();

    // one sweep (three DELETEs) — not one per request
    expect(executeRaw).toHaveBeenCalledTimes(3);
  });

  it('swallows and logs a reap failure without affecting the request', async () => {
    const warn = jest
      .spyOn(
        (storage as unknown as { logger: { warn: (m: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    executeRaw.mockRejectedValue(
      new Error('reap boom at 10.0.0.9 for tenant secret-tenant'),
    );
    queryRaw.mockResolvedValue([{ count: 2, blocked_until: null }]);

    const rec = await storage.increment('k', 60000, 120, 0, 'long');
    await flushReap();

    expect(rec.totalHits).toBe(2);
    expect(rec.isBlocked).toBe(false);
    expect(warn).toHaveBeenCalledWith('Expired throttle-row reap failed');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('10.0.0.9');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret-tenant');
    warn.mockRestore();
  });
});
