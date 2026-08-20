import {
  ForbiddenException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiSettingsStore } from './ai-settings.store';
import { AI_USAGE_CATEGORY } from './ai-usage-meter.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Fail-closed contract for the paid-AI gate.
 *
 * 1. `profiles.tenant_id` is nullable (`String? @db.Uuid`, schema.prisma:3697)
 *    and AiController passes `req.user?.tenant_id ?? ''`, so a tenant-less
 *    principal reaches this store with an empty string. assertAllowed used to
 *    `return` on that input, skipping BOTH the per-tenant feature toggle and
 *    the per-tenant daily spend cap. It must deny.
 * 2. The daily cap itself was unenforceable: each invocation was recorded as a
 *    `resource_usage_logs` row whose `resource_id` was set to the TENANT id,
 *    while the live DDL declares
 *    `resource_id uuid NOT NULL REFERENCES public.shared_resources(id)`
 *    (supabase/migrations/20260610190000_wave_d_content.sql:111). Every insert
 *    was rejected, the error was swallowed, the count never advanced past 0 and
 *    the tenant could bill unlimited paid Anthropic calls.
 */

const TENANT = 'tenant-ai-fixture-0001';
const TODAY = new Date().toISOString().slice(0, 10);

/** Fake meter store implementing the guarded-UPDATE / seed-INSERT semantics. */
function meterStore() {
  const rows: {
    tenant_id: string;
    settings: {
      day?: string;
      count?: number;
      features?: Record<string, number>;
    };
  }[] = [];
  const $executeRaw = jest.fn((q: Prisma.Sql) => {
    const text = (q.strings ?? []).join(' ').replace(/\s+/g, ' ');
    const values = q.values as unknown[];
    const day = values.find(
      (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
    ) as string;
    const limit = values.find((v) => typeof v === 'number') as number;
    const tenant = values.find(
      (v) => typeof v === 'string' && v.startsWith('tenant-'),
    ) as string;
    const feature = values.find(
      (v) => typeof v === 'string' && v.endsWith('_enabled'),
    ) as string;
    const row = rows.find((r) => r.tenant_id === tenant);

    if (text.includes('INSERT INTO tenant_settings')) {
      if (row) return Promise.resolve(0);
      rows.push({ tenant_id: tenant, settings: { day, count: 1 } });
      return Promise.resolve(1);
    }
    if (text.includes("'features'")) {
      if (!row || row.settings.day !== day) return Promise.resolve(0);
      const features = row.settings.features ?? {};
      features[feature] = (features[feature] ?? 0) + 1;
      row.settings.features = features;
      return Promise.resolve(1);
    }
    if (!row) return Promise.resolve(0);
    if (row.settings.day !== day) {
      row.settings = { day, count: 1 };
      return Promise.resolve(1);
    }
    if ((row.settings.count ?? 0) < limit) {
      row.settings.count = (row.settings.count ?? 0) + 1;
      return Promise.resolve(1);
    }
    return Promise.resolve(0);
  });
  return { rows, $executeRaw };
}

describe('AiSettingsStore — the paid-AI gate fails CLOSED', () => {
  let meter: ReturnType<typeof meterStore>;
  let mockPrisma: {
    tenant_settings: { findFirst: jest.Mock; create: jest.Mock };
    // Present ONLY so that reverting the fix (back to the FK-violating
    // resource_usage_logs counter) reproduces PRODUCTION rather than crashing
    // on a missing mock: the insert is rejected exactly as Postgres rejects it,
    // and the count therefore never advances.
    resource_usage_logs: { count: jest.Mock; create: jest.Mock };
    $executeRaw: jest.Mock;
  };
  let store: AiSettingsStore;
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    meter = meterStore();
    mockPrisma = {
      tenant_settings: { findFirst: jest.fn(), create: jest.fn() },
      resource_usage_logs: {
        count: jest.fn().mockResolvedValue(0),
        create: jest
          .fn()
          .mockRejectedValue(
            new Error(
              'insert or update on table "resource_usage_logs" violates foreign ' +
                'key constraint "resource_usage_logs_resource_id_fkey"',
            ),
          ),
      },
      $executeRaw: meter.$executeRaw,
    };
    store = new AiSettingsStore(mockPrisma as unknown as PrismaService);
  });

  afterEach(() => {
    warn.mockRestore();
    error.mockRestore();
  });

  const withLimit = (daily_limit: number) =>
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({
      id: 's1',
      settings: { translation_enabled: true, daily_limit },
      created_at: null,
      updated_at: null,
    });

  // ── (1) unresolved tenant ────────────────────────────────────────────────
  it.each([['' as const], ['   ' as const]])(
    'assertAllowed(%p) throws 403 AI_TENANT_UNRESOLVED and touches no tenant row',
    async (tenant) => {
      await expect(
        store.assertAllowed(tenant, 'translation_enabled'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        store.assertAllowed(tenant, 'translation_enabled'),
      ).rejects.toMatchObject({
        response: { code: 'AI_TENANT_UNRESOLVED' },
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockPrisma.tenant_settings.findFirst).not.toHaveBeenCalled();
      expect(meter.$executeRaw).not.toHaveBeenCalled();
    },
  );

  it('logs the denial at warn (observable, not silent)', async () => {
    await expect(
      store.assertAllowed('', 'homework_generation_enabled'),
    ).rejects.toThrow(ForbiddenException);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('unresolved tenant context'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('homework_generation_enabled'),
    );
  });

  it('denies a disabled feature before spending a metered unit', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({
      id: 's1',
      settings: { translation_enabled: false, daily_limit: 100 },
      created_at: null,
      updated_at: null,
    });
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).rejects.toMatchObject({ response: { code: 'AI_FEATURE_DISABLED' } });
    expect(meter.$executeRaw).not.toHaveBeenCalled();
  });

  // ── (2) the daily cap actually stops at daily_limit ──────────────────────
  it('REGRESSION: the (daily_limit + 1)-th call of the day is refused with 429', async () => {
    withLimit(2);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    await store.recordInvocation(TENANT, 'translation_enabled');
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    await store.recordInvocation(TENANT, 'translation_enabled');

    // Third attempt on a daily_limit of 2 — this is the call the old, always
    // -rejected usage insert could never stop.
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
      response: { code: 'AI_DAILY_LIMIT_REACHED' },
    });
    expect(meter.rows).toHaveLength(1);
    expect(meter.rows[0].settings.count).toBe(2);
  });

  it('REGRESSION: the 429 names the tenant’s configured limit', async () => {
    withLimit(1);
    await store.assertAllowed(TENANT, 'translation_enabled');
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).rejects.toThrow(/daily AI limit \(1\)/);
  });

  it('REGRESSION: reserves the unit BEFORE the provider call, not after it', async () => {
    withLimit(5);
    await store.assertAllowed(TENANT, 'translation_enabled');
    // The gate alone advanced the counter — a caller that never reaches
    // recordInvocation (provider error, crash) cannot retry for free.
    expect(meter.rows[0].settings.count).toBe(1);
  });

  it('the meter row is written to its own tenant_settings category', async () => {
    withLimit(5);
    await store.assertAllowed(TENANT, 'translation_enabled');
    const text = (meter.$executeRaw.mock.calls[0][0] as Prisma.Sql).strings
      .join(' ')
      .replace(/\s+/g, ' ');
    const values = (meter.$executeRaw.mock.calls[0][0] as Prisma.Sql)
      .values as unknown[];
    expect(text).toContain('UPDATE tenant_settings');
    expect(values).toContain(AI_USAGE_CATEGORY);
    expect(values).toContain(TENANT);
  });

  // ── fail-closed on a meter outage ────────────────────────────────────────
  it('REGRESSION: a meter-store failure DENIES (503) instead of granting', async () => {
    withLimit(10);
    mockPrisma.$executeRaw = jest
      .fn()
      .mockRejectedValue(new Error('relation does not exist'));
    store = new AiSettingsStore(mockPrisma as unknown as PrismaService);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).rejects.toMatchObject({
      response: { code: 'AI_USAGE_METER_UNAVAILABLE' },
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('reservation FAILED'),
    );
  });

  // ── PRESERVATION ─────────────────────────────────────────────────────────
  it('PRESERVATION: still ALLOWS a resolvable tenant that is enabled and under budget', async () => {
    withLimit(100);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    expect(meter.rows[0].settings).toMatchObject({ day: TODAY, count: 1 });
  });

  it('PRESERVATION: daily_limit <= 0 is uncapped — no reservation at all', async () => {
    withLimit(0);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    expect(meter.$executeRaw).not.toHaveBeenCalled();
  });

  it('PRESERVATION: absent settings default to enabled with the 100/day cap', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    expect(meter.rows[0].settings.count).toBe(1);
  });

  // ── recordInvocation ─────────────────────────────────────────────────────
  it('recordInvocation warns instead of silently skipping when tenant is unresolved', async () => {
    await store.recordInvocation('  ', 'translation_enabled');
    expect(meter.$executeRaw).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('NOT metered'));
  });

  it('recordInvocation attributes the call to its feature WITHOUT double-charging', async () => {
    withLimit(100);
    await store.assertAllowed(TENANT, 'translation_enabled');
    await store.recordInvocation(TENANT, 'translation_enabled');
    expect(meter.rows[0].settings.count).toBe(1);
    expect(meter.rows[0].settings.features).toEqual({
      translation_enabled: 1,
    });
  });

  it('recordInvocation never fails the already-served response', async () => {
    mockPrisma.$executeRaw = jest
      .fn()
      .mockRejectedValue(new Error('tally write failed'));
    store = new AiSettingsStore(mockPrisma as unknown as PrismaService);
    await expect(
      store.recordInvocation(TENANT, 'translation_enabled'),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('AI usage record failed'),
    );
  });
});
