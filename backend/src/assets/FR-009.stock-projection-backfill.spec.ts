import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  compareProjection,
  RECONCILE_PAGE_SIZE,
  refreshStockProjection,
} from './asset-stock-reconciliation.helper';
import { AssetStockReconciliationService } from './asset-stock-reconciliation.service';
import {
  hashStockItemId,
  STOCK_PROJECTION_RUNBOOK,
  withNegativeAttemptSignal,
} from './asset-stock-signals.helper';
import { negativeStock } from './asset-stock-balance.helper';

/**
 * FR-009 (BP-BLUEPRINT-0754-001) / US-59.4 and the Data Model "Existing
 * tables" paragraph: current_quantity is a projection materialised from the
 * signed ledger, backfilled by one OPENING_BALANCE movement per item and
 * checked by a reconciliation job that pages on any mismatch.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const ITEM_A = '80000000-0000-4000-8000-000000000001';
const ITEM_B = '80000000-0000-4000-8000-000000000002';

function signalLines(log: jest.SpyInstance): Array<Record<string, unknown>> {
  return log.mock.calls
    .map((c) => String(c[0]))
    .filter((line) => line.includes('ASSET_STOCK_SIGNAL'))
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe('FR-009 stock projection backfill and reconciliation', () => {
  let log: jest.SpyInstance;
  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  describe('opening-balance backfill migration', () => {
    const dir = join(__dirname, '../../../supabase/migrations');
    const file = readdirSync(dir).find((f) =>
      f.endsWith('_stock_opening_balance_projection.sql'),
    );
    const sql = file ? readFileSync(join(dir, file), 'utf8') : '';
    const body = sql
      .split('\n')
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n');

    it('FR-009: exactly one backfill migration exists, timestamped after the ledger', () => {
      expect(file).toBeDefined();
      expect(
        readdirSync(dir).filter((f) =>
          f.endsWith('_stock_opening_balance_projection.sql'),
        ),
      ).toHaveLength(1);
      // Stage-3 renumbered migrations (58b8f8663), so the ledger timestamp is
      // read from its own file rather than pinned.
      const ledger = readdirSync(dir).filter((f) =>
        f.endsWith('_stock_ledger.sql'),
      );
      expect(ledger).toHaveLength(1);
      expect(file!.slice(0, 14) > ledger[0].slice(0, 14)).toBe(true);
    });

    it('FR-009: writes OPENING_BALANCE receipts from current_quantity with a deterministic intent', () => {
      expect(body).toMatch(/INSERT INTO public\.stock_movements/);
      expect(body).toMatch(/'OPENING_BALANCE'/);
      expect(body).toMatch(/'RECEIPT'/);
      expect(body).toMatch(/c\.current_quantity::numeric\(18,6\)/);
      expect(body).toMatch(
        /md5\('feature59:opening-balance:' \|\| c\.tenant_id::text \|\| ':' \|\| c\.id::text\)::uuid/,
      );
      expect(body).toMatch(/ON CONFLICT \(tenant_id, intent_id\) DO NOTHING/);
      expect(body).not.toMatch(/gen_random_uuid\(\)/);
    });

    it('FR-009: never writes the projection, never converts money, never deletes', () => {
      expect(body).not.toMatch(/UPDATE public\.store_items/);
      expect(body).not.toMatch(/\bDELETE\b/);
      expect(body).not.toMatch(/unit_cost|currency/);
    });

    it('FR-009: skips items it cannot represent and items already on the ledger', () => {
      expect(body).toMatch(/i\.organization_id IS NOT NULL/);
      expect(body).toMatch(/i\.current_quantity > 0/);
      expect(body).toMatch(/NOT EXISTS \(/);
    });

    it('FR-009: each opening movement gets its audit row in the same statement', () => {
      expect(body).toMatch(/INSERT INTO public\.audit_logs/);
      expect(body).toMatch(/asset\.stock\.opening_balance\.backfilled/);
    });
  });

  describe('projection comparison', () => {
    it('FR-009: equal decimals agree regardless of scale', () => {
      expect(
        compareProjection({ id: ITEM_A, projection: '7.00', ledger: '7' }),
      ).toBeNull();
    });

    it('FR-009: any difference is a mismatch with its direction', () => {
      expect(
        compareProjection({ id: ITEM_A, projection: '7.01', ledger: '7' }),
      ).toBe('projection_above_ledger');
      expect(
        compareProjection({ id: ITEM_A, projection: '0', ledger: '0.000001' }),
      ).toBe('projection_below_ledger');
    });
  });

  describe('refreshStockProjection', () => {
    it('FR-009: rewrites current_quantity only from the ON_HAND ledger sum, scoped to tenant and school', async () => {
      const executeRaw = jest.fn().mockResolvedValue(1);
      await refreshStockProjection(
        { $executeRaw: executeRaw } as unknown as Prisma.TransactionClient,
        TENANT,
        SCHOOL,
        ITEM_A,
      );
      const q = executeRaw.mock.calls[0][0] as Prisma.Sql;
      expect(q.sql).toMatch(/SUM|sum\(m\.quantity\)/);
      expect(q.sql).toMatch(/m\.bucket = 'ON_HAND'/);
      expect(q.sql).toMatch(/m\.tenant_id = .*m\.organization_id = /s);
      expect(q.sql).toMatch(/i\.tenant_id = .*i\.organization_id = /s);
      expect(q.values).toEqual(
        expect.arrayContaining([TENANT, SCHOOL, ITEM_A]),
      );
    });
  });

  describe('reconciliation job', () => {
    function prismaWith(pages: unknown[][]): {
      prisma: PrismaService;
      queryRaw: jest.Mock;
    } {
      const queryRaw = jest.fn();
      for (const page of pages) queryRaw.mockResolvedValueOnce(page);
      queryRaw.mockResolvedValue([]);
      return {
        prisma: { $queryRaw: queryRaw } as unknown as PrismaService,
        queryRaw,
      };
    }

    it('FR-009: signals stock_equation_mismatch for each differing item with a redacted, runbook-linked line', async () => {
      const { prisma } = prismaWith([
        [{ tenant_id: TENANT, organization_id: SCHOOL }],
        [
          { id: ITEM_A, projection: '7.00', ledger: '7.000000' },
          { id: ITEM_B, projection: '12.00', ledger: '10.000000' },
        ],
      ]);
      const result = await new AssetStockReconciliationService(
        prisma,
      ).reconcileAll();
      expect(result).toMatchObject({
        items_checked: 2,
        mismatches: 1,
        complete: true,
      });
      const lines = signalLines(log);
      const mismatch = lines.filter(
        (l) => l.signal === 'stock_equation_mismatch',
      );
      expect(mismatch).toHaveLength(1);
      expect(mismatch[0]).toMatchObject({
        metric: 'stock_equation_mismatch_total',
        operation_id: result.operation_id,
        item: hashStockItemId(ITEM_B),
        direction: 'projection_above_ledger',
        threshold: 0,
        runbook: STOCK_PROJECTION_RUNBOOK,
      });
      expect(mismatch[0].owner).toEqual(expect.any(String));
      const raw = JSON.stringify(mismatch[0]);
      for (const secret of [ITEM_B, TENANT, SCHOOL, '12.00', '10.000000']) {
        expect(raw).not.toContain(secret);
      }
    });

    it('FR-009: records projection_rebuild_seconds for every run, even a clean one', async () => {
      const { prisma } = prismaWith([[]]);
      const result = await new AssetStockReconciliationService(
        prisma,
      ).reconcileAll();
      expect(result.mismatches).toBe(0);
      const rebuild = signalLines(log).find(
        (l) => l.metric === 'projection_rebuild_seconds',
      );
      expect(rebuild).toMatchObject({
        operation_id: result.operation_id,
        items_checked: 0,
        mismatches: 0,
        runbook: 'Stock projection mismatch',
      });
      expect(typeof rebuild!.value).toBe('number');
    });

    it('FR-009: every item read binds tenant and school leaf; school-less items bind IS NULL', async () => {
      const { prisma, queryRaw } = prismaWith([
        [
          { tenant_id: TENANT, organization_id: null },
          { tenant_id: TENANT, organization_id: SCHOOL },
        ],
        [{ id: ITEM_A, projection: '3.00', ledger: '0' }],
        [],
      ]);
      const result = await new AssetStockReconciliationService(
        prisma,
      ).reconcileAll();
      expect(result.mismatches).toBe(1);
      const nullScope = queryRaw.mock.calls[1][0] as Prisma.Sql;
      expect(nullScope.sql).toMatch(
        /i\.tenant_id = .*i\.organization_id IS NULL/s,
      );
      const leaf = queryRaw.mock.calls[2][0] as Prisma.Sql;
      expect(leaf.sql).toMatch(/i\.tenant_id = .*i\.organization_id = /s);
      expect(leaf.values).toEqual(expect.arrayContaining([TENANT, SCHOOL]));
    });

    it('FR-009: reads are keyset-paginated at the page bound', async () => {
      const full = Array.from({ length: RECONCILE_PAGE_SIZE }, (_, i) => ({
        id: `80000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        projection: '1',
        ledger: '1',
      }));
      const { prisma, queryRaw } = prismaWith([
        [{ tenant_id: TENANT, organization_id: SCHOOL }],
        full,
        [],
      ]);
      const result = await new AssetStockReconciliationService(
        prisma,
      ).reconcileAll();
      expect(result.items_checked).toBe(RECONCILE_PAGE_SIZE);
      const second = queryRaw.mock.calls[2][0] as Prisma.Sql;
      expect(second.sql).toMatch(/i\.id > /);
      expect(second.values).toContain(full[full.length - 1].id);
      for (const call of queryRaw.mock.calls) {
        expect((call[0] as Prisma.Sql).sql).toMatch(/LIMIT/);
      }
    });

    it('FR-009: the job never writes the projection or the ledger', async () => {
      const executeRaw = jest.fn();
      const queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ tenant_id: TENANT, organization_id: SCHOOL }])
        .mockResolvedValueOnce([{ id: ITEM_A, projection: '9', ledger: '1' }])
        .mockResolvedValue([]);
      await new AssetStockReconciliationService({
        $queryRaw: queryRaw,
        $executeRaw: executeRaw,
      } as unknown as PrismaService).reconcileAll();
      expect(executeRaw).not.toHaveBeenCalled();
      for (const call of queryRaw.mock.calls) {
        expect((call[0] as Prisma.Sql).sql).not.toMatch(/UPDATE|INSERT|DELETE/);
      }
    });
  });

  describe('stock_negative_attempt_total', () => {
    it('FR-009: a STOCK.BALANCE.NEGATIVE refusal is counted and rethrown unchanged', async () => {
      const refusal = negativeStock('That would take the stock below zero.');
      await expect(
        withNegativeAttemptSignal('asset.stock.movement.append', ITEM_A, () =>
          Promise.reject(refusal),
        ),
      ).rejects.toBe(refusal);
      const line = signalLines(log).find(
        (l) => l.metric === 'stock_negative_attempt_total',
      );
      expect(line).toMatchObject({
        increment: 1,
        operation: 'asset.stock.movement.append',
        item: hashStockItemId(ITEM_A),
      });
      expect(JSON.stringify(line)).not.toContain(ITEM_A);
    });

    it('FR-009: other refusals are not counted', async () => {
      await expect(
        withNegativeAttemptSignal('asset.stock.movement.append', ITEM_A, () =>
          Promise.reject(new Error('other')),
        ),
      ).rejects.toThrow('other');
      expect(
        signalLines(log).some(
          (l) => l.metric === 'stock_negative_attempt_total',
        ),
      ).toBe(false);
    });
  });
});
