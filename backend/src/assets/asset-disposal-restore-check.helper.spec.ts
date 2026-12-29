import { PayloadTooLargeException } from '@nestjs/common';
import { checkDisposalRestore } from './asset-disposal-restore-check.helper';
import { AssetStockReconciliationService } from './asset-stock-reconciliation.service';
import { resolveAssetCapability } from './asset-capability.helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-stock-signals.helper', () => ({
  recordProjectionRebuildSeconds: jest.fn(),
  recordStockEquationMismatch: jest.fn(),
}));

interface DisposalRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  asset_id: string;
  state: string;
}
interface AssetRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  status: string | null;
}

type Where = Record<string, unknown>;

/** Applies the subset of Prisma `where` the check uses, so scope is real. */
function matches(row: Record<string, unknown>, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (cond && typeof cond === 'object') {
      const c = cond as { in?: unknown[]; gt?: string };
      if (c.in) return c.in.includes(row[key]);
      if (c.gt !== undefined) return String(row[key]) > c.gt;
    }
    return row[key] === cond;
  });
}

function fakePrisma(disposals: DisposalRow[], assets: AssetRow[]) {
  const disposalFind = jest.fn(
    (args: {
      where: Where;
      take: number;
      distinct?: string[];
      orderBy?: Record<string, 'asc'>;
    }) => {
      const sortKey = Object.keys(args.orderBy ?? { id: 'asc' })[0];
      let rows = disposals
        .filter((d) => matches(d as never, args.where))
        .sort((a, b) =>
          String(a[sortKey as keyof DisposalRow]).localeCompare(
            String(b[sortKey as keyof DisposalRow]),
          ),
        );
      if (args.distinct) {
        const seen = new Set<string>();
        rows = rows.filter((d) => {
          const k = d.organization_id;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      return Promise.resolve(rows.slice(0, args.take));
    },
  );
  const assetFind = jest.fn((args: { where: Where; take: number }) =>
    Promise.resolve(
      assets.filter((a) => matches(a as never, args.where)).slice(0, args.take),
    ),
  );
  return {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
    asset_disposals: {
      findMany: disposalFind,
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    assets: {
      findMany: assetFind,
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
}

const T1 = '10000000-0000-0000-0000-000000000001';
const T2 = '10000000-0000-0000-0000-000000000002';
const O1 = '20000000-0000-0000-0000-000000000001';
const O2 = '20000000-0000-0000-0000-000000000002';

function seed() {
  const disposals: DisposalRow[] = [
    // Disposed, but the restored row came back available: must be flagged.
    {
      id: 'd1',
      tenant_id: T1,
      organization_id: O1,
      asset_id: 'a1',
      state: 'DISPOSED',
    },
    // Disposed and still disposed: correct, not reported.
    {
      id: 'd2',
      tenant_id: T1,
      organization_id: O1,
      asset_id: 'a2',
      state: 'DISPOSED',
    },
    // Legitimately reversed disposal: the asset is back in service by design.
    {
      id: 'd3',
      tenant_id: T1,
      organization_id: O1,
      asset_id: 'a3',
      state: 'REVERSED',
    },
    // Approved but not completed: not terminal, not reported.
    {
      id: 'd4',
      tenant_id: T1,
      organization_id: O1,
      asset_id: 'a4',
      state: 'APPROVED',
    },
    // Another school in the same tenant, resurrected.
    {
      id: 'd5',
      tenant_id: T1,
      organization_id: O2,
      asset_id: 'a5',
      state: 'DISPOSED',
    },
    // Another tenant, resurrected.
    {
      id: 'd6',
      tenant_id: T2,
      organization_id: O1,
      asset_id: 'a6',
      state: 'DISPOSED',
    },
  ];
  const assets: AssetRow[] = [
    { id: 'a1', tenant_id: T1, organization_id: O1, status: 'available' },
    { id: 'a2', tenant_id: T1, organization_id: O1, status: 'disposed' },
    { id: 'a3', tenant_id: T1, organization_id: O1, status: 'in_use' },
    { id: 'a4', tenant_id: T1, organization_id: O1, status: 'in_use' },
    { id: 'a5', tenant_id: T1, organization_id: O2, status: 'assigned' },
    { id: 'a6', tenant_id: T2, organization_id: O1, status: 'available' },
  ];
  return { disposals, assets };
}

function expectNoWrites(prisma: ReturnType<typeof fakePrisma>) {
  expect(prisma.$executeRaw).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.assets.update).not.toHaveBeenCalled();
  expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  expect(prisma.asset_disposals.update).not.toHaveBeenCalled();
  expect(prisma.asset_disposals.updateMany).not.toHaveBeenCalled();
  expect(prisma.asset_disposals.create).not.toHaveBeenCalled();
}

describe('BP-BLUEPRINT-0764-001 FR-012 backup restore does not resurrect a disposed asset', () => {
  const resolveCap = resolveAssetCapability as jest.Mock;

  beforeEach(() => jest.clearAllMocks());

  it('reports a disposed asset restored as available as DISPOSED_VERIFY and writes nothing', async () => {
    const { disposals, assets } = seed();
    const prisma = fakePrisma(disposals, assets);
    resolveCap.mockResolvedValue({
      tenantId: T1,
      scope: { tenantWide: false, organizationIds: [O1] },
    });
    const service = new AssetStockReconciliationService(prisma as never);

    const result = await service.reconcileForActor('u1');

    expect(result.disposed_verify).toEqual([
      {
        flag: 'DISPOSED_VERIFY',
        disposal_id: 'd1',
        asset_id: 'a1',
        organization_id: O1,
        current_status: 'available',
      },
    ]);
    expect(result.complete).toBe(true);
    // Forward correction only: the asset stays as found, never made available.
    expect(assets.find((a) => a.id === 'a1')?.status).toBe('available');
    expectNoWrites(prisma);
  });

  it('does not report a correctly disposed, reversed or unfinished disposal', async () => {
    const { disposals, assets } = seed();
    const prisma = fakePrisma(
      disposals.filter((d) => d.id !== 'd1'),
      assets,
    );
    resolveCap.mockResolvedValue({
      tenantId: T1,
      scope: { tenantWide: false, organizationIds: [O1] },
    });
    const service = new AssetStockReconciliationService(prisma as never);

    const result = await service.reconcileForActor('u1');

    expect(result.disposed_verify).toEqual([]);
    expectNoWrites(prisma);
  });

  it("never reads or reports another school's or another tenant's asset", async () => {
    const { disposals, assets } = seed();
    const prisma = fakePrisma(disposals, assets);
    resolveCap.mockResolvedValue({
      tenantId: T1,
      scope: { tenantWide: false, organizationIds: [O1] },
    });
    const service = new AssetStockReconciliationService(prisma as never);

    const result = await service.reconcileForActor('u1');

    const reported = (result.disposed_verify ?? []).map((m) => m.asset_id);
    expect(reported).not.toContain('a5');
    expect(reported).not.toContain('a6');
    expect(prisma.asset_disposals.findMany).toHaveBeenCalled();
    for (const [args] of prisma.asset_disposals.findMany.mock.calls) {
      expect(args.where).toMatchObject({ tenant_id: T1, organization_id: O1 });
      expect(args.take).toBeLessThanOrEqual(100);
    }
    expect(prisma.assets.findMany).toHaveBeenCalled();
    for (const [args] of prisma.assets.findMany.mock.calls) {
      expect(args.where).toMatchObject({ tenant_id: T1, organization_id: O1 });
      expect(args.take).toBeLessThanOrEqual(100);
    }
    expectNoWrites(prisma);
  });

  it('tenant-wide scope checks each school of the caller tenant only', async () => {
    const { disposals, assets } = seed();
    const prisma = fakePrisma(disposals, assets);
    resolveCap.mockResolvedValue({
      tenantId: T1,
      scope: { tenantWide: true, organizationIds: [] },
    });
    const service = new AssetStockReconciliationService(prisma as never);

    const result = await service.reconcileForActor('u1');

    expect(
      (result.disposed_verify ?? []).map((m) => [
        m.asset_id,
        m.organization_id,
      ]),
    ).toEqual([
      ['a1', O1],
      ['a5', O2],
    ]);
    for (const [args] of prisma.asset_disposals.findMany.mock.calls) {
      expect(args.where).toMatchObject({ tenant_id: T1 });
    }
    for (const [args] of prisma.assets.findMany.mock.calls) {
      expect(args.where.tenant_id).toBe(T1);
      expect([O1, O2]).toContain(args.where.organization_id);
    }
    expectNoWrites(prisma);
  });

  /** `total` completed disposals in one school leaf; the first `bad` contradict. */
  function bulk(total: number, bad: number) {
    const disposals: DisposalRow[] = [];
    const assets: AssetRow[] = [];
    for (let i = 0; i < total; i += 1) {
      const n = String(i).padStart(5, '0');
      const scope = { tenant_id: T1, organization_id: O1 };
      disposals.push({
        ...scope,
        id: `d${n}`,
        asset_id: `a${n}`,
        state: 'DISPOSED',
      });
      assets.push({
        ...scope,
        id: `a${n}`,
        status: i < bad ? 'available' : 'disposed',
      });
    }
    const byId = new Map(assets.map((a) => [a.id, a]));
    const prisma = fakePrisma(disposals, assets);
    prisma.assets.findMany.mockImplementation((args) => {
      const ids = (args.where.id as { in: string[] }).in;
      return Promise.resolve(ids.flatMap((id) => byId.get(id) ?? []));
    });
    return prisma;
  }

  const check = (prisma: ReturnType<typeof fakePrisma>) =>
    checkDisposalRestore(prisma as never, T1, [O1]);

  it('returns every mismatch at exactly the mismatch ceiling (INV-TRUTH-006)', async () => {
    const result = await check(bulk(100, 100));
    expect(result.mismatches).toHaveLength(100);
    expect(result.complete).toBe(true);
  });

  it('refuses one mismatch past the ceiling instead of truncating (INV-TRUTH-006)', async () => {
    const prisma = bulk(101, 101);
    await expect(check(prisma)).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
    expectNoWrites(prisma);
  });

  it('completes at exactly the row ceiling (INV-TRUTH-006)', async () => {
    await expect(check(bulk(10_000, 0))).resolves.toEqual({
      mismatches: [],
      complete: true,
    });
  });

  it('refuses one row past the ceiling instead of stopping short (INV-TRUTH-006)', async () => {
    const prisma = bulk(10_001, 0);
    await expect(check(prisma)).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
    expectNoWrites(prisma);
  });

  it('pages disposals by keyset within the school leaf', async () => {
    const disposals: DisposalRow[] = [];
    const assets: AssetRow[] = [];
    for (let i = 0; i < 150; i += 1) {
      const n = String(i).padStart(4, '0');
      disposals.push({
        id: `d${n}`,
        tenant_id: T1,
        organization_id: O1,
        asset_id: `a${n}`,
        state: 'DISPOSED',
      });
      assets.push({
        id: `a${n}`,
        tenant_id: T1,
        organization_id: O1,
        status: i === 120 ? 'available' : 'disposed',
      });
    }
    const prisma = fakePrisma(disposals, assets);
    resolveCap.mockResolvedValue({
      tenantId: T1,
      scope: { tenantWide: false, organizationIds: [O1] },
    });
    const service = new AssetStockReconciliationService(prisma as never);

    const result = await service.reconcileForActor('u1');

    expect((result.disposed_verify ?? []).map((m) => m.asset_id)).toEqual([
      'a0120',
    ]);
    const calls = prisma.asset_disposals.findMany.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1][0].where.id).toEqual({ gt: 'd0099' });
    expectNoWrites(prisma);
  });
});
