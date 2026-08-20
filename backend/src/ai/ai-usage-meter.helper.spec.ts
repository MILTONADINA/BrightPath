import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AI_USAGE_CATEGORY,
  reserveDailyAiUnit,
  tallyAiFeatureUse,
  utcDayKey,
} from './ai-usage-meter.helper';

/**
 * The old meter inserted one `resource_usage_logs` row per paid AI call and
 * counted today's rows. That table's live DDL declares
 * `resource_id uuid NOT NULL REFERENCES public.shared_resources(id)` and the
 * writer passed the TENANT id, so EVERY insert was rejected, the count stayed
 * 0 and `daily_limit` never fired. These tests exercise the replacement against
 * a fake that IMPLEMENTS the SQL semantics (guarded UPDATE, ON CONFLICT DO
 * NOTHING) rather than asserting on call shapes.
 */

const TENANT = 'tenant-meter-fixture-0001';
const OTHER = 'tenant-meter-fixture-0002';
const TODAY = '2026-08-18';
const YESTERDAY = '2026-08-17';

interface MeterRow {
  tenant_id: string;
  setting_category: string;
  settings: { day?: string; count?: number; features?: Record<string, number> };
}

/** Values are located by shape, so the fake is independent of bind order. */
function bound(q: Prisma.Sql) {
  const values = q.values as unknown[];
  return {
    text: (q.strings ?? []).join(' ').replace(/\s+/g, ' '),
    day: values.find(
      (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
    ) as string | undefined,
    limit: values.find((v) => typeof v === 'number') as number | undefined,
    tenant: values.find(
      (v) => typeof v === 'string' && v.startsWith('tenant-'),
    ) as string | undefined,
    feature: values.find(
      (v) => typeof v === 'string' && v.endsWith('_enabled'),
    ) as string | undefined,
  };
}

/**
 * In-memory Postgres stand-in for the two meter statements.
 * `onSeedAttempt` simulates a concurrent writer winning the INSERT race.
 */
function fakeMeter(
  initial: MeterRow[] = [],
  onSeedAttempt?: (rows: MeterRow[], day: string) => void,
) {
  const rows: MeterRow[] = initial.map((r) => ({
    ...r,
    settings: { ...r.settings },
  }));
  const find = (tenant?: string) =>
    rows.find(
      (r) => r.tenant_id === tenant && r.setting_category === AI_USAGE_CATEGORY,
    );

  const $executeRaw = jest.fn((q: Prisma.Sql) => {
    const { text, day, limit, tenant, feature } = bound(q);
    // Every statement is tenant- and category-scoped (Prisma runs as
    // service_role and bypasses RLS, so this is the only isolation there is).
    expect(text).toMatch(
      text.includes('INSERT INTO')
        ? /INSERT INTO tenant_settings \(tenant_id, setting_category/
        : /WHERE tenant_id = .*AND setting_category = /,
    );
    expect(typeof tenant).toBe('string');

    if (text.includes('INSERT INTO tenant_settings')) {
      onSeedAttempt?.(rows, day as string);
      if (find(tenant)) return Promise.resolve(0); // ON CONFLICT DO NOTHING
      rows.push({
        tenant_id: tenant as string,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day, count: 1 },
      });
      return Promise.resolve(1);
    }

    const row = find(tenant);
    if (text.includes("'features'")) {
      if (!row || row.settings.day !== day) return Promise.resolve(0);
      const features = row.settings.features ?? {};
      features[feature as string] = (features[feature as string] ?? 0) + 1;
      row.settings.features = features;
      return Promise.resolve(1);
    }

    // Guarded reservation UPDATE.
    if (!row) return Promise.resolve(0);
    if (row.settings.day !== day) {
      row.settings = { day, count: 1 };
      return Promise.resolve(1);
    }
    if ((row.settings.count ?? 0) < (limit as number)) {
      row.settings.count = (row.settings.count ?? 0) + 1;
      return Promise.resolve(1);
    }
    return Promise.resolve(0);
  });

  return {
    prisma: { $executeRaw } as unknown as Pick<PrismaService, '$executeRaw'>,
    rows,
    $executeRaw,
    row: () => find(TENANT),
  };
}

describe('utcDayKey', () => {
  it('is the UTC calendar day, not the local one', () => {
    expect(utcDayKey(new Date('2026-08-18T23:59:59.000Z'))).toBe('2026-08-18');
    expect(utcDayKey(new Date('2026-08-19T00:00:00.000Z'))).toBe('2026-08-19');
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
    expect(meter.row()?.settings.count).toBe(limit);
  });

  it('REGRESSION: the reserved unit is DURABLE — it survives into the next call', async () => {
    const meter = fakeMeter();
    await reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY);
    // The old meter's write was rejected by a foreign key and swallowed, so the
    // stored count stayed 0 forever; here it must actually advance.
    expect(meter.row()?.settings).toEqual({ day: TODAY, count: 1 });
    await reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY);
    expect(meter.row()?.settings.count).toBe(2);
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
    const meter = fakeMeter([
      {
        tenant_id: TENANT,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day: YESTERDAY, count: 99 },
      },
    ]);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 100, TODAY),
    ).resolves.toBe(true);
    expect(meter.row()?.settings).toEqual({ day: TODAY, count: 1 });
  });

  it('PRESERVATION: one tenant’s exhausted cap never blocks another tenant', async () => {
    const meter = fakeMeter([
      {
        tenant_id: OTHER,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day: TODAY, count: 50 },
      },
    ]);
    await expect(
      reserveDailyAiUnit(meter.prisma, OTHER, 50, TODAY),
    ).resolves.toBe(false);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 50, TODAY),
    ).resolves.toBe(true);
    expect(meter.rows.find((r) => r.tenant_id === OTHER)?.settings.count).toBe(
      50,
    );
  });

  it('loses the seed race without losing the concurrent writer’s unit', async () => {
    // A concurrent request inserts today's row between our UPDATE and INSERT.
    const meter = fakeMeter([], (rows, day) => {
      if (rows.length === 0) {
        rows.push({
          tenant_id: TENANT,
          setting_category: AI_USAGE_CATEGORY,
          settings: { day, count: 1 },
        });
      }
    });
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 10, TODAY),
    ).resolves.toBe(true);
    // 1 from the concurrent writer + 1 from our retried increment — the
    // ON CONFLICT DO NOTHING must never clobber the other unit back to 1.
    expect(meter.row()?.settings.count).toBe(2);
  });

  it('refuses (rather than seeding a second row) when the row is at the cap', async () => {
    const meter = fakeMeter([
      {
        tenant_id: TENANT,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day: TODAY, count: 2 },
      },
    ]);
    await expect(
      reserveDailyAiUnit(meter.prisma, TENANT, 2, TODAY),
    ).resolves.toBe(false);
    expect(meter.rows).toHaveLength(1);
    expect(meter.row()?.settings.count).toBe(2);
  });

  it('propagates a store failure instead of reporting a reservation', async () => {
    const prisma = {
      $executeRaw: jest.fn().mockRejectedValue(new Error('meter offline')),
    } as unknown as Pick<PrismaService, '$executeRaw'>;
    await expect(reserveDailyAiUnit(prisma, TENANT, 10, TODAY)).rejects.toThrow(
      'meter offline',
    );
  });
});

describe('tallyAiFeatureUse', () => {
  it('records the feature breakdown WITHOUT re-charging the reserved unit', async () => {
    const meter = fakeMeter([
      {
        tenant_id: TENANT,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day: TODAY, count: 7 },
      },
    ]);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    await tallyAiFeatureUse(
      meter.prisma,
      TENANT,
      'homework_generation_enabled',
      TODAY,
    );
    expect(meter.row()?.settings.count).toBe(7);
    expect(meter.row()?.settings.features).toEqual({
      translation_enabled: 2,
      homework_generation_enabled: 1,
    });
  });

  it('is a no-op against a stale day (never resurrects yesterday’s row)', async () => {
    const meter = fakeMeter([
      {
        tenant_id: TENANT,
        setting_category: AI_USAGE_CATEGORY,
        settings: { day: YESTERDAY, count: 4 },
      },
    ]);
    await tallyAiFeatureUse(meter.prisma, TENANT, 'translation_enabled', TODAY);
    expect(meter.row()?.settings).toEqual({ day: YESTERDAY, count: 4 });
  });
});
