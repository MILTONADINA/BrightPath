import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { fetchQuotaBreaches } from './platform-quota-breaches.helper';

/**
 * R113-18 regression.
 *
 * The helper queried `quota_counters`, a relation that exists in no migration,
 * behind a to_regclass probe — so it returned [] on every call, forever, and
 * PlatformObservabilityPanels.tsx rendered that as a bold "0 tenants currently
 * over limits" while real over-quota tenants sat in `usage_counters`.
 */
describe('fetchQuotaBreaches', () => {
  const logger = { error: jest.fn() } as unknown as Logger;
  let queryRaw: jest.Mock;
  let prisma: PrismaService;

  beforeEach(() => {
    queryRaw = jest.fn().mockResolvedValue([]);
    prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    jest.clearAllMocks();
  });

  const sqlOf = (call = 0) =>
    (queryRaw.mock.calls[call][0] as string[]).join(' ');

  it('queries the live usage_counters table, with no phantom relation or probe', async () => {
    await fetchQuotaBreaches(prisma, logger);

    expect(queryRaw).toHaveBeenCalledTimes(1); // no to_regclass short-circuit
    expect(sqlOf()).toContain('FROM usage_counters');
    expect(sqlOf()).not.toContain('quota_counters');
    expect(sqlOf()).not.toContain('to_regclass');
  });

  // Counters are per billing period. Without this scope a tenant that blew its
  // limit in a previous period is reported as CURRENTLY over limits.
  it('scopes the breach to the current billing period', async () => {
    await fetchQuotaBreaches(prisma, logger);

    expect(sqlOf()).toContain('qc.period_start <= NOW()');
    expect(sqlOf()).toContain('qc.period_end IS NULL OR qc.period_end > NOW()');
  });

  it('keeps the tenant_subscription → plan_definitions → plan_entitlements bridge', async () => {
    await fetchQuotaBreaches(prisma, logger);

    const sql = sqlOf();
    expect(sql).toContain('JOIN tenant_subscription ts');
    expect(sql).toContain('JOIN plan_catalog pc ON ts.plan_id = pc.id');
    expect(sql).toContain('JOIN plan_definitions pd ON pd.tier = pc.name');
    expect(sql).toContain('pe.feature_key = qc.counter_key');
    expect(sql).toContain('qc.current_value > pe.limit_value');
  });

  // usage_counters.current_value is BIGINT and Prisma returns a JS BigInt for a
  // raw BIGINT column; JSON.stringify throws on BigInt, so an un-coerced row
  // would 500 the endpoint exactly when a breach exists.
  it('coerces the BIGINT current_value to a JSON-serialisable number', async () => {
    queryRaw.mockResolvedValue([
      {
        tenant_id: 't1',
        tenant_name: 'School A',
        counter_key: 'sms_sent',
        current_value: BigInt(1500),
        limit_value: 1000,
      },
    ]);

    const [breach] = await fetchQuotaBreaches(prisma, logger);

    expect(typeof breach.current_value).toBe('number');
    expect(breach.current_value).toBe(1500);
    expect(() => JSON.stringify(breach)).not.toThrow();
  });

  it('passes a plain numeric counter through unchanged', async () => {
    queryRaw.mockResolvedValue([
      {
        tenant_id: 't1',
        tenant_name: 'School A',
        counter_key: 'students',
        current_value: 150,
        limit_value: 100,
      },
    ]);

    await expect(fetchQuotaBreaches(prisma, logger)).resolves.toEqual([
      {
        tenant_id: 't1',
        tenant_name: 'School A',
        counter_key: 'students',
        current_value: 150,
        limit_value: 100,
      },
    ]);
  });

  // "We could not check" must never render as "0 breaches" — the panel has a
  // QueryUnavailable branch precisely for this, and it only fires on a reject.
  it('propagates a query failure rather than fabricating an empty result', async () => {
    queryRaw.mockRejectedValue(new Error('connection reset'));

    await expect(fetchQuotaBreaches(prisma, logger)).rejects.toThrow(
      'connection reset',
    );
    expect(logger.error).toHaveBeenCalledWith(
      'getQuotaBreaches failed',
      'connection reset',
    );
  });

  it('logs a non-Error throw through the || fallback arm', async () => {
    queryRaw.mockRejectedValue('raw-string-err');

    await expect(fetchQuotaBreaches(prisma, logger)).rejects.toBe(
      'raw-string-err',
    );
    expect(logger.error).toHaveBeenCalledWith(
      'getQuotaBreaches failed',
      'raw-string-err',
    );
  });
});
