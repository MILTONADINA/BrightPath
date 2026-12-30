import { Prisma } from '@prisma/client';
import { AssetStockReconciliationService } from './asset-stock-reconciliation.service';
import { AssetStockReconciliationController } from './asset-stock-reconciliation.controller';
import {
  compareProjection,
  readProjectionPage,
  readReconcileScopes,
  readTenantScopes,
  refreshStockProjection,
  RECONCILE_PAGE_SIZE,
} from './asset-stock-reconciliation.helper';
import { resolveAssetCapability } from './asset-capability.helper';
import {
  recordProjectionRebuildSeconds,
  recordStockEquationMismatch,
} from './asset-stock-signals.helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-stock-signals.helper', () => ({
  recordProjectionRebuildSeconds: jest.fn(),
  recordStockEquationMismatch: jest.fn(),
}));

const sqlText = (call: unknown[]): string =>
  (call[0] as Prisma.Sql).sql.replace(/\s+/g, ' ');

describe('FR-009 stock projection reconciliation', () => {
  const resolveCap = resolveAssetCapability as jest.Mock;
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    asset_disposals: { findMany: jest.Mock };
    assets: { findMany: jest.Mock };
  };
  let service: AssetStockReconciliationService;

  beforeEach(() => {
    jest.clearAllMocks();
    // The FR-012 disposal restore check reads these; no disposals by default.
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      asset_disposals: { findMany: jest.fn().mockResolvedValue([]) },
      assets: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new AssetStockReconciliationService(prisma as never);
  });

  describe('compareProjection', () => {
    it('treats equal decimals as matching regardless of scale', () => {
      expect(
        compareProjection({ id: 'a', projection: '7.00', ledger: '7' }),
      ).toBeNull();
    });
    it('reports direction of a mismatch', () => {
      expect(
        compareProjection({ id: 'a', projection: '7.004', ledger: '7' }),
      ).toBe('projection_above_ledger');
      expect(compareProjection({ id: 'a', projection: '1', ledger: '2' })).toBe(
        'projection_below_ledger',
      );
    });
  });

  describe('helpers bind tenant and school predicates', () => {
    it('refreshStockProjection predicates tenant, school and item', async () => {
      await refreshStockProjection(prisma as never, 't1', 'o1', 'i1');
      const sql = prisma.$executeRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sql.values).toEqual(['t1', 'o1', 'i1', 'i1', 't1', 'o1']);
    });
    it('readProjectionPage uses the school-less query when organization is null', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await readProjectionPage(prisma as never, 't1', null, null);
      const text = sqlText(prisma.$queryRaw.mock.calls[0]);
      expect(text).toContain('i.organization_id IS NULL');
      expect((prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).values).toEqual([
        't1',
        RECONCILE_PAGE_SIZE,
      ]);
    });
    it('readProjectionPage keysets after an id within a school leaf', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await readProjectionPage(prisma as never, 't1', 'o1', 'last');
      const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sql.values).toEqual([
        't1',
        'o1',
        't1',
        'o1',
        'last',
        RECONCILE_PAGE_SIZE,
      ]);
    });
    it('readReconcileScopes pages from the start and after a null-school scope', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await readReconcileScopes(prisma as never, null);
      expect(sqlText(prisma.$queryRaw.mock.calls[0])).not.toContain(
        'WHERE (s.tenant_id',
      );
      await readReconcileScopes(prisma as never, {
        tenant_id: 't1',
        organization_id: null,
      });
      const sql = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
      expect(sql.values.slice(0, 2)).toEqual([
        't1',
        '00000000-0000-0000-0000-000000000000',
      ]);
      await readReconcileScopes(prisma as never, {
        tenant_id: 't1',
        organization_id: 'o9',
      });
      expect((prisma.$queryRaw.mock.calls[2][0] as Prisma.Sql).values[1]).toBe(
        'o9',
      );
    });
    it('readTenantScopes limits to granted schools without querying', async () => {
      const scopes = await readTenantScopes(prisma as never, 't1', [
        'o1',
        'o2',
      ]);
      expect(scopes).toEqual([
        { tenant_id: 't1', organization_id: 'o1' },
        { tenant_id: 't1', organization_id: 'o2' },
      ]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
    it('readTenantScopes queries the tenant when tenant-wide', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', organization_id: null },
      ]);
      await expect(
        readTenantScopes(prisma as never, 't1', null),
      ).resolves.toHaveLength(1);
      expect((prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).values[0]).toBe(
        't1',
      );
    });
  });

  describe('reconcileForActor', () => {
    it('propagates a capability denial without reading data', async () => {
      resolveCap.mockRejectedValue(new Error('denied'));
      await expect(service.reconcileForActor('u1')).rejects.toThrow('denied');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('reconciles only granted school leaves and signals mismatches', async () => {
      resolveCap.mockResolvedValue({
        tenantId: 't1',
        scope: { tenantWide: false, organizationIds: ['o1'] },
      });
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'i1', projection: '5', ledger: '5' },
        { id: 'i2', projection: '6', ledger: '5' },
      ]);
      const result = await service.reconcileForActor('u1');
      expect(resolveCap).toHaveBeenCalledWith(
        prisma,
        'u1',
        'asset.stock.projection.reconcile',
      );
      expect(result).toMatchObject({
        items_checked: 2,
        mismatches: 1,
        complete: true,
      });
      expect(recordStockEquationMismatch).toHaveBeenCalledWith(
        result.operation_id,
        'i2',
        'projection_above_ledger',
      );
      expect(recordProjectionRebuildSeconds).toHaveBeenCalledWith(
        result.operation_id,
        expect.any(Number),
        2,
        1,
      );
      const values = (prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).values;
      expect(values).toContain('t1');
      expect(values).toContain('o1');
    });

    it('tenant-wide scope queries the tenant and pages items', async () => {
      resolveCap.mockResolvedValue({
        tenantId: 't1',
        scope: { tenantWide: true },
      });
      const full = Array.from({ length: RECONCILE_PAGE_SIZE }, (_, n) => ({
        id: `i${n}`,
        projection: '1',
        ledger: '1',
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce([{ tenant_id: 't1', organization_id: 'o1' }])
        .mockResolvedValueOnce(full)
        .mockResolvedValueOnce([]);
      const result = await service.reconcileForActor('u1');
      expect(result).toMatchObject({
        items_checked: RECONCILE_PAGE_SIZE,
        mismatches: 0,
        complete: true,
      });
      expect(
        (prisma.$queryRaw.mock.calls[2][0] as Prisma.Sql).values,
      ).toContain(`i${RECONCILE_PAGE_SIZE - 1}`);
    });

    it('reports incomplete when a full page of scopes is returned', async () => {
      const ids = Array.from(
        { length: RECONCILE_PAGE_SIZE },
        (_, n) => `o${n}`,
      );
      resolveCap.mockResolvedValue({
        tenantId: 't1',
        scope: { tenantWide: false, organizationIds: ids },
      });
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(service.reconcileForActor('u1')).resolves.toMatchObject({
        complete: false,
      });
    });

    it('controller delegates with the caller id', async () => {
      const svc = { reconcileForActor: jest.fn().mockResolvedValue({ ok: 1 }) };
      const ctrl = new AssetStockReconciliationController(svc as never);
      await expect(ctrl.reconcile({ user: { sub: 'u7' } })).resolves.toEqual({
        ok: 1,
      });
      expect(svc.reconcileForActor).toHaveBeenCalledWith('u7');
    });
  });

  describe('reconcileAll', () => {
    it('walks scope pages and stops at the item ceiling', async () => {
      const scopes = Array.from({ length: RECONCILE_PAGE_SIZE }, (_, n) => ({
        tenant_id: 't1',
        organization_id: `o${n}`,
      }));
      const page = Array.from({ length: RECONCILE_PAGE_SIZE }, (_, n) => ({
        id: `i${n}`,
        projection: '0',
        ledger: '0',
      }));
      prisma.$queryRaw.mockImplementation((sql: Prisma.Sql) =>
        Promise.resolve(sql.sql.includes('DISTINCT') ? scopes : page),
      );
      const result = await service.reconcileAll();
      expect(result.complete).toBe(false);
      expect(result.items_checked).toBe(10_000);
    });

    it('finishes when the scope page is short, continuing after the last full page', async () => {
      const scopes = Array.from({ length: RECONCILE_PAGE_SIZE }, (_, n) => ({
        tenant_id: 't1',
        organization_id: `o${n}`,
      }));
      let scopeCalls = 0;
      prisma.$queryRaw.mockImplementation((sql: Prisma.Sql) => {
        if (sql.sql.includes('DISTINCT')) {
          scopeCalls += 1;
          return Promise.resolve(scopeCalls === 1 ? scopes : []);
        }
        return Promise.resolve([]);
      });
      const result = await service.reconcileAll();
      expect(result).toMatchObject({ complete: true, items_checked: 0 });
      expect(scopeCalls).toBe(2);
    });
  });
});
