import { PostgresThrottlerStorage } from './postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';

describe('PostgresThrottlerStorage', () => {
  let storage: PostgresThrottlerStorage;
  let queryRaw: jest.Mock;

  beforeEach(() => {
    queryRaw = jest.fn();
    storage = new PostgresThrottlerStorage({
      $queryRaw: queryRaw,
    } as unknown as PrismaService);
  });

  it('records a hit and reports not-blocked while under the limit', async () => {
    queryRaw.mockResolvedValue([{ count: 3 }]);
    const rec = await storage.increment('1.2.3.4', 60000, 120, 0, 'long');
    expect(rec.totalHits).toBe(3);
    expect(rec.isBlocked).toBe(false);
    expect(rec.timeToBlockExpire).toBe(0);
    expect(rec.timeToExpire).toBeGreaterThan(0);
    // namespaced + atomic upsert against the rate_limit table
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('reports blocked once the count exceeds the limit', async () => {
    queryRaw.mockResolvedValue([{ count: 6 }]);
    const rec = await storage.increment('1.2.3.4', 1000, 5, 0, 'short');
    expect(rec.totalHits).toBe(6);
    expect(rec.isBlocked).toBe(true);
    expect(rec.timeToBlockExpire).toBeGreaterThan(0);
  });

  it('uses blockDuration for timeToBlockExpire when provided', async () => {
    queryRaw.mockResolvedValue([{ count: 200 }]);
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

  it('fails CLOSED (blocked) for the sensitive `short` bucket when the DB throws', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    const rec = await storage.increment('k', 1000, 5, 0, 'short');
    expect(rec.isBlocked).toBe(true);
    expect(rec.totalHits).toBeGreaterThan(5);
  });

  it('isolates counters per throttler tier (name in the identifier)', async () => {
    queryRaw.mockResolvedValue([{ count: 1 }]);
    await storage.increment('same-ip', 1000, 5, 0, 'short');
    await storage.increment('same-ip', 60000, 120, 0, 'long');
    const id1 = queryRaw.mock.calls[0][0].values?.[0];
    const id2 = queryRaw.mock.calls[1][0].values?.[0];
    expect(id1).toContain('thr:short:');
    expect(id2).toContain('thr:long:');
    expect(id1).not.toEqual(id2);
  });
});
