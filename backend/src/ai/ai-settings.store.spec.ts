import {
  ForbiddenException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiSettingsStore } from './ai-settings.store';
import { AI_USAGE_CATEGORY } from './ai-usage-meter.helper';
import { KvRow, mutateSql, runKvStatement } from '../../test/support/sql-fake';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Fail-closed contract for the paid-AI gate.
 *
 * 1. `profiles.tenant_id` is nullable (`String? @db.Uuid`, schema.prisma:3697)
 *    and AiController uses `requireTenantId(req.user?.tenant_id)`, so a
 *    tenant-less principal is refused upstream; the store still defends against an empty string. assertAllowed used to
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

/**
 * Fake meter store — INV-VERIFY-023.
 *
 * This used to carry an independent JavaScript copy of the cap
 * (`if ((row.settings.count ?? 0) < limit) …`) and of the day-rollover reset,
 * with `limit` picked out of the bind list positionally and the WHERE clause
 * never inspected. The suite is titled "the paid-AI gate fails CLOSED", so the
 * mock was the sole authority for the very gate it claimed to prove: turning
 * `< ${limit}::int` into `<= ${limit}::int` in ai-usage-meter.helper.ts left
 * the (daily_limit + 1)-th-call regression test green.
 *
 * It now EXECUTES the statement the helper built (test/support/sql-fake.ts):
 * the guard, the CASE arms and the jsonb it stores all come from the SQL.
 */
function meterStore() {
  const rows: KvRow[] = [];
  const $executeRaw = jest.fn((q: Prisma.Sql) =>
    Promise.resolve(runKvStatement(q, rows)),
  );
  return { rows, $executeRaw };
}

interface MeterSettings {
  day?: string;
  count?: number;
  features?: Record<string, number>;
}

const settingsOf = (row?: KvRow): MeterSettings =>
  (row?.settings ?? {}) as MeterSettings;

describe('AiSettingsStore — the paid-AI gate fails CLOSED', () => {
  let meter: ReturnType<typeof meterStore>;
  let mockPrisma: {
    tenants: { findUnique: jest.Mock };
    tenant_settings: { findFirst: jest.Mock; create: jest.Mock };
    // Present ONLY so that reverting the fix (back to the FK-violating
    // resource_usage_logs counter) reproduces PRODUCTION rather than crashing
    // on a missing mock: the insert is rejected exactly as Postgres rejects it,
    // and the count therefore never advances.
    resource_usage_logs: { count: jest.Mock; create: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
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
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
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
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { entitled: true, limit_value: null, reserved: true },
        ]),
      $executeRaw: meter.$executeRaw,
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(mockPrisma),
      ),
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
        store.assertAllowed(tenant, 'translation_enabled', 'ai_translations'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        store.assertAllowed(tenant, 'translation_enabled', 'ai_translations'),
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
      store.assertAllowed('', 'homework_generation_enabled', 'ai_homework'),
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
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).rejects.toMatchObject({ response: { code: 'AI_FEATURE_DISABLED' } });
    expect(meter.$executeRaw).not.toHaveBeenCalled();
  });

  // ── (2) the daily cap actually stops at daily_limit ──────────────────────
  it('REGRESSION: the (daily_limit + 1)-th call of the day is refused with 429', async () => {
    withLimit(2);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    await store.recordInvocation(TENANT, 'translation_enabled');
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    await store.recordInvocation(TENANT, 'translation_enabled');

    // Third attempt on a daily_limit of 2 — this is the call the old, always
    // -rejected usage insert could never stop.
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
      response: { code: 'AI_DAILY_LIMIT_REACHED' },
    });
    expect(meter.rows).toHaveLength(1);
    expect(settingsOf(meter.rows[0]).count).toBe(2);
  });

  it('REGRESSION: the 429 names the tenant’s configured limit', async () => {
    withLimit(1);
    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).rejects.toThrow(/daily AI limit \(1\)/);
  });

  it('REGRESSION: reserves the unit BEFORE the provider call, not after it', async () => {
    withLimit(5);
    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
    // The gate alone advanced the counter — a caller that never reaches
    // recordInvocation (provider error, crash) cannot retry for free.
    expect(settingsOf(meter.rows[0]).count).toBe(1);
  });

  it('the meter row is written to its own tenant_settings category', async () => {
    withLimit(5);
    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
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
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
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
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    expect(settingsOf(meter.rows[0])).toMatchObject({ day: TODAY, count: 1 });
  });

  it('PRESERVATION: daily_limit <= 0 is uncapped — no reservation at all', async () => {
    withLimit(0);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    expect(meter.$executeRaw).not.toHaveBeenCalled();
  });

  it('PRESERVATION: absent settings default to enabled with the 100/day cap', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    expect(settingsOf(meter.rows[0]).count).toBe(1);
  });

  // ── recordInvocation ─────────────────────────────────────────────────────
  it('recordInvocation warns instead of silently skipping when tenant is unresolved', async () => {
    await store.recordInvocation('  ', 'translation_enabled');
    expect(meter.$executeRaw).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('NOT metered'));
  });

  it('recordInvocation attributes the call to its feature WITHOUT double-charging', async () => {
    withLimit(100);
    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
    await store.recordInvocation(TENANT, 'translation_enabled');
    expect(settingsOf(meter.rows[0]).count).toBe(1);
    expect(settingsOf(meter.rows[0]).features).toEqual({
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

  // ── INV-VERIFY-023 ───────────────────────────────────────────────────────
  it('MUTATION SENTINEL: the 429 is the SQL guard’s verdict, not the fake’s', async () => {
    withLimit(2);
    const rows: KvRow[] = [];
    // Same store, same fake — but every statement is rewritten `< $limit` →
    // `<= $limit` on its way to the evaluator, exactly as a one-character edit
    // to ai-usage-meter.helper.ts would ship it. Under the old fake (which
    // applied its own `count < limit`) this changed nothing at all.
    mockPrisma.$executeRaw = jest.fn((q: Prisma.Sql) => {
      let statement = q;
      try {
        statement = mutateSql(q, /, 0\) < $/, ', 0) <= ');
      } catch {
        // Statements without the cap guard (seed INSERT, feature tally) pass
        // through untouched.
      }
      return Promise.resolve(runKvStatement(statement, rows));
    });
    store = new AiSettingsStore(mockPrisma as unknown as PrismaService);

    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
    await store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations');
    // The (daily_limit + 1)-th call — refused above, ALLOWED here.
    await expect(
      store.assertAllowed(TENANT, 'translation_enabled', 'ai_translations'),
    ).resolves.toBeUndefined();
    expect(settingsOf(rows[0]).count).toBe(3);
  });
});
