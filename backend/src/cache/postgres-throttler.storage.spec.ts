import { PostgresThrottlerStorage } from './postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';

describe('PostgresThrottlerStorage', () => {
  let storage: PostgresThrottlerStorage;
  let queryRaw: jest.Mock;
  let executeRaw: jest.Mock;

  beforeEach(() => {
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

  it('fails OPEN (not blocked) for a non-sensitive bucket when the DB throws', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    const rec = await storage.increment('k', 60000, 120, 0, 'long');
    expect(rec.isBlocked).toBe(false);
    expect(rec.totalHits).toBe(0);
  });

  it('fails OPEN for an ordinary route using the global one-second short tier', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    const rec = await storage.increment('k', 1000, 5, 0, 'short');
    expect(rec.isBlocked).toBe(false);
    expect(rec.totalHits).toBe(0);
  });

  it('fails CLOSED for an explicit auth/OTP short route when the DB throws', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    const rec = await storage.increment('k', 60000, 3, 0, 'short');
    expect(rec.isBlocked).toBe(true);
    expect(rec.totalHits).toBeGreaterThan(3);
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

  it('enforces an absolute block after the fixed window rolls over', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-17T10:59:59.900Z'));
    const counts = new Map<number, number>();
    let blockedUntil = 0;
    queryRaw.mockImplementation(async (sql) => {
      const statement = sql.strings.join('');
      const now = Date.now();
      // The fake models the database behavior encoded by active_block. Removing
      // that lookup makes the first request in the new bucket pass again.
      if (
        statement.includes('active_block') &&
        !statement.includes('AND FALSE') &&
        blockedUntil > now
      ) {
        return [{ count: 4, blocked_until: new Date(blockedUntil) }];
      }
      const bucket = Math.floor(now / 3_600_000);
      const count = (counts.get(bucket) ?? 0) + 1;
      counts.set(bucket, count);
      if (count > 3) blockedUntil = now + 3_600_000;
      return [
        {
          count,
          blocked_until: count > 3 ? new Date(blockedUntil) : null,
        },
      ];
    });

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

  // Regression: rate_limit / idempotency_keys grew unbounded — nothing in the
  // codebase ever deleted the expired rows both writers stamp expires_at on.
  it('reaps expired rate_limit and idempotency_keys rows on the first hit', async () => {
    queryRaw.mockResolvedValue([{ count: 1, blocked_until: null }]);
    await storage.increment('k', 1000, 5, 0, 'short');
    await Promise.resolve();
    await Promise.resolve();

    expect(executeRaw).toHaveBeenCalledTimes(2);
    const sql1 = String(executeRaw.mock.calls[0][0].strings.join(''));
    expect(sql1).toContain('DELETE FROM public.rate_limit');
    expect(sql1).toContain('expires_at < now()');
    expect(String(executeRaw.mock.calls[1][0].strings.join(''))).toContain(
      'DELETE FROM public.idempotency_keys',
    );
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
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    // one sweep (two DELETEs) — not one per request
    expect(executeRaw).toHaveBeenCalledTimes(2);
  });

  it('swallows and logs a reap failure without affecting the request', async () => {
    const warn = jest
      .spyOn(
        (storage as unknown as { logger: { warn: (m: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    executeRaw.mockRejectedValue(new Error('reap boom'));
    queryRaw.mockResolvedValue([{ count: 2, blocked_until: null }]);

    const rec = await storage.increment('k', 60000, 120, 0, 'long');
    await Promise.resolve();
    await Promise.resolve();

    expect(rec.totalHits).toBe(2);
    expect(rec.isBlocked).toBe(false);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Expired-row reap failed'),
    );
    warn.mockRestore();
  });
});
