import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { KvRow, mutateSql, runKvStatement } from '../../test/support/sql-fake';
import {
  AI_USAGE_CATEGORY,
  reserveDailyAiUnit,
  tallyAiFeatureUse,
  tenantAiDayKey,
} from './ai-usage-meter.helper';

/**
 * The old meter inserted one `resource_usage_logs` row per paid AI call and
 * counted today's rows. That table's live DDL declares
 * `resource_id uuid NOT NULL REFERENCES public.shared_resources(id)` and the
 * writer passed the TENANT id, so EVERY insert was rejected, the count stayed
 * 0 and `daily_limit` never fired.
 *
 * INV-VERIFY-023 — this suite used to stub `$executeRaw` with a fake that
 * re-implemented the cap in JavaScript (`if (count < limit) …`) and the
 * day-rollover reset (`if (row.settings.day !== day) …`). The cap IS the SQL:
 *
 *     AND (settings->>'day' IS DISTINCT FROM ${day}::text
 *          OR COALESCE((settings->>'count')::int, 0) < ${limit}::int)
 *
 * so `reserveDailyAiUnit` returned whatever that JavaScript decided and the
 * statement had no behavioural coverage at all: turning `<` into `<=` billed
 * every tenant an extra paid Anthropic call a day with the whole suite green.
 *
 * The fake below owns NO rules. It runs the subject's actual statement through
 * a small SQL evaluator (test/support/sql-fake.ts) against in-memory rows, so
 * every verdict here is the statement's verdict. The two MUTATION SENTINEL
 * tests prove that binding by mutating the helper's own SQL and watching the
 * behaviour change.
 */

const TENANT = 'tenant-meter-fixture-0001';
const OTHER = 'tenant-meter-fixture-0002';
const TODAY = '2026-08-18';
const YESTERDAY = '2026-08-17';

interface MeterSettings {
  day?: string;
  count?: number;
  features?: Record<string, number>;
}

const settingsOf = (row?: KvRow): MeterSettings =>
  (row?.settings ?? {}) as MeterSettings;

const meterRow = (settings: MeterSettings, tenant = TENANT): KvRow => ({
  tenant_id: tenant,
  setting_category: AI_USAGE_CATEGORY,
  settings: { ...settings } as Record<string, unknown>,
});

/**
 * In-memory Postgres stand-in. It stores rows and EXECUTES the statement it is
 * handed; `onSeedAttempt` simulates a concurrent writer winning the INSERT race.
 */
function fakeMeter(
  initial: KvRow[] = [],
  onSeedAttempt?: (rows: KvRow[], day: string) => void,
) {
  const rows: KvRow[] = initial.map((r) => ({
    ...r,
    settings: { ...(r.settings ?? {}) },
  }));
  const find = (tenant: string) =>
    rows.find(
      (r) => r.tenant_id === tenant && r.setting_category === AI_USAGE_CATEGORY,
    );

  const $executeRaw = jest.fn((q: Prisma.Sql) => {
    const text = (q.strings ?? []).join(' ').replace(/\s+/g, ' ');
    // Every statement is tenant- and category-scoped (Prisma runs as
    // service_role and bypasses RLS, so this is the only isolation there is).
    expect(text).toMatch(
      text.includes('INSERT INTO')
        ? /INSERT INTO tenant_settings \(tenant_id, setting_category/
        : /WHERE tenant_id = .*AND setting_category = /,
    );
    expect(
      (q.values as unknown[]).some(
        (v) => typeof v === 'string' && v.startsWith('tenant-'),
      ),
    ).toBe(true);

    if (text.includes('INSERT INTO tenant_settings')) {
      const day = (q.values as unknown[]).find(
        (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
      ) as string;
      onSeedAttempt?.(rows, day);
    }
    return Promise.resolve(runKvStatement(q, rows));
  });

  return {
    prisma: { $executeRaw } as unknown as Pick<PrismaService, '$executeRaw'>,
    rows,
    $executeRaw,
    row: () => find(TENANT),
  };
}

/** The helper's OWN reservation statement, captured as it builds it. */
async function captureReserveStatement(): Promise<Prisma.Sql> {
  const meter = fakeMeter();
  await reserveDailyAiUnit(meter.prisma, TENANT, 5, TODAY);
  return meter.$executeRaw.mock.calls[0][0] as Prisma.Sql;
}

describe('tenantAiDayKey', () => {
  it('uses the tenant calendar day rather than the server UTC day', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    } as unknown as PrismaService;

    await expect(
      tenantAiDayKey(prisma, TENANT, new Date('2026-08-18T22:30:00.000Z')),
    ).resolves.toBe('2026-08-19');
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: TENANT },
      select: { timezone: true },
    });
  });
});

describe('reserveDailyAiUnit', () => {
  it('REGRESSION: grants exactly daily_limit units per day, then refuses', async () => {
    const limit = 3;
    const meter = fakeMeter();
    const verdicts: boolean[] = [];
    for (let i = 0; i < limit + 2; i++) {
      verdicts.push(
        await reserveDailyAiUnit(meter.prisma, TENANT, limit, TODAY),
      );
    }
    expect(verdicts).toHaveLength(limit + 2);
    expect(verdicts.slice(0, limit)).toEqual([true, true, true]);
    expect(verdicts.slice(limit)).toEqual([false, false]);
    expect(settingsOf(meter.row()).count).toBe(limit);
  });

  it('REGRESSION: the reserved unit is DURABLE — it survives into the next call', async () => {
    const meter = fakeMeter();
    await reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY);
    // The old meter's write was rejected by a foreign key and swallowed, so the
    // stored count stayed 0 forever; here it must actually advance.
    expect(settingsOf(meter.row())).toEqual({ day: TODAY, count: 1 });
    await reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY);
    expect(settingsOf(meter.row()).count).toBe(2);
  });

  it('seeds the tenant’s first row of the day and grants that unit', async () => {
    const meter = fakeMeter();
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 5, TODAY),
    ).resolves.toBe(true);
    expect(meter.rows).toHaveLength(1);
    expect(meter.rows[0]).toMatchObject({
      tenant_id: TENANT,
      setting_category: AI_USAGE_CATEGORY,
      settings: { day: TODAY, count: 1 },
    });
  });

  it('PRESERVATION: a day rollover resets the counter for a capped-out tenant', async () => {
    const meter = fakeMeter([meterRow({ day: YESTERDAY, count: 99 })]);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY),
    ).resolves.toBe(true);
    expect(settingsOf(meter.row())).toEqual({ day: TODAY, count: 1 });
  });

  it('PRESERVATION: one tenant’s exhausted cap never blocks another tenant', async () => {
    const meter = fakeMeter([meterRow({ day: TODAY, count: 50 }, OTHER)]);
    await expect(
      reserveDailyAiUnit(meter.prisma, OTHER, 50, TODAY),
    ).resolves.toBe(false);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 50, TODAY),
    ).resolves.toBe(true);
    expect(
      settingsOf(meter.rows.find((r) => r.tenant_id === OTHER)).count,
    ).toBe(50);
  });

  it('loses the seed race without losing the concurrent writer’s unit', async () => {
    // A concurrent request inserts today's row between our UPDATE and INSERT.
    const meter = fakeMeter([], (rows, day) => {
      if (rows.length === 0) rows.push(meterRow({ day, count: 1 }));
    });
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 10, TODAY),
    ).resolves.toBe(true);
    // 1 from the concurrent writer + 1 from our retried increment — the
    // ON CONFLICT DO NOTHING must never clobber the other unit back to 1.
    expect(settingsOf(meter.row()).count).toBe(2);
  });

  it('refuses (rather than seeding a second row) when the row is at the cap', async () => {
    const meter = fakeMeter([meterRow({ day: TODAY, count: 2 })]);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 2, TODAY),
    ).resolves.toBe(false);
    expect(meter.rows).toHaveLength(1);
    expect(settingsOf(meter.row()).count).toBe(2);
  });

  it('propagates a store failure instead of reporting a reservation', async () => {
    const prisma = {
      $executeRaw: jest.fn().mockRejectedValue(new Error('meter offline')),
    } as unknown as Pick<PrismaService, '$executeRaw'>;
    await expect(reserveDailyAiUnit(prisma, TENANT, 10, TODAY)).rejects.toThrow(
      'meter offline',
    );
  });

  it('MUTATION SENTINEL: the cap is the statement’s WHERE, not this suite’s JS', async () => {
    const reserve = await captureReserveStatement();
    const atCap = () => [meterRow({ day: TODAY, count: 5 })];

    // daily_limit is 5 and the row already holds 5 — the real statement
    // matches nothing.
    expect(runKvStatement(reserve, atCap())).toBe(0);

    // The single-character mutation the old fake could not see. `<` → `<=`
    // grants a SIXTH unit on a daily_limit of 5, i.e. one extra paid Anthropic
    // call per tenant per day, forever.
    const overShoot = mutateSql(reserve, /, 0\) < $/, ', 0) <= ');
    const rows = atCap();
    expect(runKvStatement(overShoot, rows)).toBe(1);
    expect(settingsOf(rows[0]).count).toBe(6);
  });

  it('MUTATION SENTINEL: the day-rollover reset is the statement’s CASE arm', async () => {
    const reserve = await captureReserveStatement();
    const stale = () => [meterRow({ day: YESTERDAY, count: 5 })];

    expect(runKvStatement(reserve, stale())).toBe(1);
    expect(settingsOf(stale()[0]).count).toBe(5); // fixture is untouched

    // Neutering the ELSE arm makes the CASE yield NULL on a rollover: the
    // tenant's meter is wiped instead of reset. Production would then hold
    // every capped tenant at its capped value and lock it out of paid AI.
    const noRollover = mutateSql(
      reserve,
      'ELSE jsonb_build_object',
      'WHEN FALSE THEN jsonb_build_object',
    );
    const rows = stale();
    expect(runKvStatement(noRollover, rows)).toBe(1);
    expect(rows[0].settings).toBeNull();
  });

  it('MUTATION SENTINEL: an unrecognised statement fails the test, never passes it', () => {
    expect(() =>
      runKvStatement(Prisma.sql`DELETE FROM tenant_settings`, []),
    ).toThrow(/only UPDATE \/ INSERT/);
  });
});

describe('tallyAiFeatureUse', () => {
  it('records the feature breakdown WITHOUT re-charging the reserved unit', async () => {
    const meter = fakeMeter([meterRow({ day: TODAY, count: 7 })]);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    await tallyAiFeatureUse(
      meter.prisma,
      TENANT,
      'homework_generation_enabled',
      TODAY,
    );
    expect(settingsOf(meter.row()).count).toBe(7);
    expect(settingsOf(meter.row()).features).toEqual({
      translation_enabled: 2,
      homework_generation_enabled: 1,
    });
  });

  it('is a no-op against a stale day (never resurrects yesterday’s row)', async () => {
    const meter = fakeMeter([meterRow({ day: YESTERDAY, count: 4 })]);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    expect(settingsOf(meter.row())).toEqual({ day: YESTERDAY, count: 4 });
  });
});
