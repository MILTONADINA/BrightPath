import { Test, TestingModule } from '@nestjs/testing';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { AssetInventoryService } from './asset-inventory.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ErrorCode as AsjErrorCode } from '../common/errors/error-codes';
import * as asjCtx from './journeys/asj-context.helper';
import * as asjFx from './journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyReportsService } from './journeys/asj-reports.service';

describe('AssetInventoryService', () => {
  let service: AssetInventoryService;

  const userId = 'user-1';
  const tenantId = 'tenant-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };
  const profileNoTenant = { id: userId, tenant_id: null };

  const ORG = 'school-1';
  const mockPrismaService = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
    inventory_items: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    // A tenant-wide admin in a one-school tenant (FR-014 backfill-free path).
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrismaService.organizations.findMany.mockResolvedValue([
      { id: ORG, parent_organization_id: null },
    ]);
    mockPrismaService.organizations.findFirst.mockResolvedValue({ id: ORG });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetInventoryService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AssetInventoryService>(AssetInventoryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ====================================================================
  // getUserTenant (tested via list)
  // ====================================================================

  describe('getUserTenant', () => {
    it('should throw BadRequestException when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(profileNoTenant);

      await expect(service.list(userId)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when profile is missing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.list(userId)).rejects.toThrow(BadRequestException);
    });
  });

  // ====================================================================
  // list
  // ====================================================================

  describe('list', () => {
    it('should return inventory items scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findMany.mockResolvedValue([
        { id: 'inv-1', item_name: 'Paper' },
      ]);
      mockPrismaService.inventory_items.count.mockResolvedValue(101);

      const result = await service.list(userId);

      expect(result).toEqual({
        data: [{ id: 'inv-1', item_name: 'Paper' }],
        meta: { page: 1, limit: 50, total: 101, hasMore: true },
      });
      expect(mockPrismaService.inventory_items.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 50,
      });
      expect(mockPrismaService.inventory_items.count).toHaveBeenCalledWith({
        where: { tenant_id: tenantId },
      });
    });

    it('should return an empty list when no items exist', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findMany.mockResolvedValue([]);
      mockPrismaService.inventory_items.count.mockResolvedValue(0);

      const result = await service.list(userId);

      expect(result).toEqual({
        data: [],
        meta: { page: 1, limit: 50, total: 0, hasMore: false },
      });
    });

    it('keeps older stock reachable through a stable searched page', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findMany.mockResolvedValue([
        { id: 'older-low-stock', item_name: 'Old projector', quantity: 0 },
      ]);
      mockPrismaService.inventory_items.count.mockResolvedValue(101);

      const result = await service.list(userId, {
        page: 2,
        limit: 100,
        search: ' projector ',
      });

      expect(result.meta).toEqual({
        page: 2,
        limit: 100,
        total: 101,
        hasMore: false,
      });
      expect(result.data[0]?.id).toBe('older-low-stock');
      expect(mockPrismaService.inventory_items.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          OR: [
            { item_name: { contains: 'projector', mode: 'insensitive' } },
            { item_code: { contains: 'projector', mode: 'insensitive' } },
            { category: { contains: 'projector', mode: 'insensitive' } },
            { location: { contains: 'projector', mode: 'insensitive' } },
          ],
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: 100,
        take: 100,
      });
    });
  });

  // ====================================================================
  // create
  // ====================================================================

  describe('create', () => {
    it('should create an inventory item scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue(null);
      mockPrismaService.inventory_items.create.mockResolvedValue({
        id: 'inv-new',
        item_name: 'A4 Paper',
      });

      const result = await service.create(
        {
          item_name: 'A4 Paper',
          item_code: 'INV-001',
          category: 'Stationery',
          quantity: 50,
          unit: 'reams',
          unit_price: 450,
          reorder_level: 10,
          location: 'Store Room 1',
          supplier: 'Text Book Centre',
        },
        userId,
      );

      expect(result.item_name).toBe('A4 Paper');
      // item_code present → duplicate guard runs first
      expect(mockPrismaService.inventory_items.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          organization_id: ORG,
          item_code: 'INV-001',
        },
        select: { id: true },
      });
      expect(mockPrismaService.inventory_items.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          organization_id: ORG,
          item_name: 'A4 Paper',
          quantity: 50,
          unit_price: 450,
        }),
      });
    });

    it('should throw ConflictException when item_code already exists in tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue({
        id: 'inv-existing',
      });

      await expect(
        service.create({ item_name: 'A4 Paper', item_code: 'INV-001' }, userId),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.inventory_items.create).not.toHaveBeenCalled();
    });

    it('stores the same trimmed item_code used by the duplicate guard', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue(null);
      mockPrismaService.inventory_items.create.mockResolvedValue({
        id: 'inv-new',
      });

      await service.create(
        { item_name: 'A4 Paper', item_code: '  INV-001  ' },
        userId,
      );

      expect(mockPrismaService.inventory_items.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          organization_id: ORG,
          item_code: 'INV-001',
        },
        select: { id: true },
      });
      expect(mockPrismaService.inventory_items.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ item_code: 'INV-001' }),
      });
    });

    it('should skip the duplicate guard when item_code is absent or blank', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.create.mockResolvedValue({
        id: 'inv-no-code',
      });

      await service.create({ item_name: 'Chalk', item_code: '   ' }, userId);

      expect(
        mockPrismaService.inventory_items.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.inventory_items.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ item_code: undefined }),
      });
    });

    it('should default quantity to 0 when not provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.create.mockResolvedValue({
        id: 'inv-default',
      });

      await service.create({ item_name: 'Chalk' }, userId);

      const callData =
        mockPrismaService.inventory_items.create.mock.calls[0][0].data;
      expect(callData.quantity).toBe(0);
      expect(callData.tenant_id).toBe(tenantId);
    });
  });

  // ====================================================================
  // update
  // ====================================================================

  describe('update', () => {
    it('should update an item when it belongs to the tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue({
        id: 'inv-1',
        tenant_id: tenantId,
        organization_id: ORG,
      });
      mockPrismaService.inventory_items.update.mockResolvedValue({
        id: 'inv-1',
        quantity: 75,
      });

      const result = await service.update('inv-1', { quantity: 75 }, userId);

      expect(result.quantity).toBe(75);
      // FR-014 (BP-BLUEPRINT-0755-001): the write carries the tenant predicate.
      expect(mockPrismaService.inventory_items.update).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, organization_id: ORG },
        data: expect.objectContaining({
          quantity: 75,
          updated_at: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when item not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { quantity: 1 }, userId),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.inventory_items.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when renaming item_code to a code taken by another row', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // 1st findFirst = existing-row fetch; 2nd findFirst = collision check
      mockPrismaService.inventory_items.findFirst
        .mockResolvedValueOnce({
          id: 'inv-1',
          tenant_id: tenantId,
          organization_id: ORG,
          item_code: 'INV-001',
        })
        .mockResolvedValueOnce({ id: 'inv-other' });

      await expect(
        service.update('inv-1', { item_code: 'INV-002' }, userId),
      ).rejects.toThrow(ConflictException);

      expect(
        mockPrismaService.inventory_items.findFirst,
      ).toHaveBeenLastCalledWith({
        where: {
          tenant_id: tenantId,
          organization_id: ORG,
          item_code: 'INV-002',
          id: { not: 'inv-1' },
        },
        select: { id: true },
      });
      expect(mockPrismaService.inventory_items.update).not.toHaveBeenCalled();
    });

    it('should skip the collision check on a same-code no-op re-send', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // Only the existing-row fetch should run; no collision lookup.
      mockPrismaService.inventory_items.findFirst.mockResolvedValueOnce({
        id: 'inv-1',
        tenant_id: tenantId,
        organization_id: ORG,
        item_code: 'INV-001',
      });
      mockPrismaService.inventory_items.update.mockResolvedValue({
        id: 'inv-1',
        item_code: 'INV-001',
      });

      const result = await service.update(
        'inv-1',
        { item_code: '  INV-001  ', quantity: 5 },
        userId,
      );

      expect(result.id).toBe('inv-1');
      // findFirst called exactly once (the existing-row fetch) — no collision check
      expect(mockPrismaService.inventory_items.findFirst).toHaveBeenCalledTimes(
        1,
      );
      expect(mockPrismaService.inventory_items.update).toHaveBeenCalled();
      expect(mockPrismaService.inventory_items.update).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, organization_id: ORG },
        data: expect.objectContaining({ item_code: 'INV-001' }),
      });
    });
  });

  // ====================================================================
  // remove
  // ====================================================================

  // FR-014 (BP-BLUEPRINT-0755-001): the stock write is predicated on the caller's
  // tenant, so a row that leaves the tenant after the ownership check is not
  // updated by a write keyed on id alone.
  describe('FR-014 BP-BLUEPRINT-0755-001: inventory writes are tenant-scoped', () => {
    it('FR-014 BP-BLUEPRINT-0755-001: an update writes only inside the caller tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue({
        id: 'inv-9',
        tenant_id: tenantId,
        organization_id: ORG,
      });
      mockPrismaService.inventory_items.update.mockResolvedValue({
        id: 'inv-9',
      });
      await service.update('inv-9', { quantity: 3 }, userId);
      expect(
        mockPrismaService.inventory_items.update.mock.calls[0][0].where,
      ).toEqual({ id: 'inv-9', tenant_id: tenantId, organization_id: ORG });
    });
  });

  describe('remove', () => {
    it('should delete an item when it belongs to the tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue({
        id: 'inv-1',
        tenant_id: tenantId,
      });
      mockPrismaService.inventory_items.deleteMany.mockResolvedValue({
        count: 1,
      });

      await expect(service.remove('inv-1', userId)).resolves.toBeUndefined();
      expect(mockPrismaService.inventory_items.deleteMany).toHaveBeenCalledWith(
        {
          where: { id: 'inv-1', tenant_id: tenantId },
        },
      );
    });

    it('should throw NotFoundException when item not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.inventory_items.findFirst.mockResolvedValue(null);

      await expect(service.remove('nonexistent', userId)).rejects.toThrow(
        NotFoundException,
      );
      expect(
        mockPrismaService.inventory_items.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});

// ---- Feature 58 (BPB-ASSET-STOCK-JOURNEYS) journey cases --------------------
type JRow = Record<string, any>;
let jSeq = 0;
const jUuid = () =>
  `aaaaaaaa-0000-4000-8000-${String(++jSeq).padStart(12, '0')}`;
const jMatches = (row: JRow, where: JRow = {}): boolean =>
  Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as JRow[]).some((w) => jMatches(row, w));
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return (cond.in as unknown[]).includes(row[key]);
      return true;
    }
    return row[key] === cond;
  });
const jApply = (row: JRow, data: JRow) => {
  for (const [key, value] of Object.entries(data)) {
    row[key] =
      value && typeof value === 'object' && 'increment' in value
        ? (row[key] ?? 0) + value.increment
        : value;
  }
};
/** In-memory table over one journey fake model: rows persist across calls. */
function memTable(
  model: Record<string, jest.Mock>,
  rows: JRow[] = [],
  onCreate?: (data: JRow, rows: JRow[]) => void,
) {
  model.findFirst.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.find((r) => jMatches(r, where)) ?? null,
  );
  model.findMany.mockImplementation(async ({ where }: { where: JRow }) =>
    rows.filter((r) => jMatches(r, where)),
  );
  model.count.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.filter((r) => jMatches(r, where)).length,
  );
  model.create.mockImplementation(async ({ data }: { data: JRow }) => {
    onCreate?.(data, rows);
    const row = { id: jUuid(), state_version: 1, version: 1, ...data };
    rows.push(row);
    return row;
  });
  model.updateMany.mockImplementation(
    async ({ where, data }: { where: JRow; data: JRow }) => {
      const hit = rows.filter((r) => jMatches(r, where));
      hit.forEach((r) => jApply(r, data));
      return { count: hit.length };
    },
  );
  return rows;
}

let asjScopeSpy: jest.SpyInstance;
const asjUseScope = () => {
  beforeEach(() => {
    asjScopeSpy = jest
      .spyOn(asjCtx, 'resolveJourneyScope')
      .mockResolvedValue(asjFx.SCOPE);
  });
  afterEach(() => asjScopeSpy.mockRestore());
};
const asjDb = (fake: asjFx.FakePrisma) => asPrisma(fake);
const ASJ_WHERE = { tenant_id: asjFx.TENANT, organization_id: asjFx.SCHOOL };

/** School cohort with disposed, missing, incomplete and later-acquired assets in two currencies. */
function asjReportWorld() {
  const prisma = asjFx.makeFakePrisma();
  const d = (v: string) => new Prisma.Decimal(v);
  const asset = (
    id: string,
    status: string,
    price: string | null,
    currency: string | null,
    purchased: string | null,
  ) => ({
    ...ASJ_WHERE,
    id,
    asset_code: id.toUpperCase(),
    asset_name: `Asset ${id}`,
    asset_category_id: 'cat-1',
    status,
    condition: 'good',
    purchase_date: purchased ? new Date(purchased) : null,
    purchase_price: price === null ? null : d(price),
    purchase_currency: currency,
    custody_version: 3,
    created_at: new Date('2026-01-01T00:00:00Z'),
  });
  const rows = [
    asset('a-active', 'in_use', '100.00', 'KES', '2026-02-01'),
    asset('a-disposed', 'disposed', '50.00', 'KES', '2026-02-02'),
    asset('a-missing', 'lost', '2000.00', 'NGN', '2026-02-03'),
    asset('a-incomplete', 'in_use', null, null, null),
    asset('a-later', 'in_use', '75.00', 'KES', '2026-12-01'),
    {
      ...asset('a-other-school', 'in_use', '9.00', 'KES', '2026-02-01'),
      organization_id: 'other',
    },
  ];
  const inCohort = (where: JRow) => {
    const asOf: Date = where.OR[0].purchase_date.lte;
    return rows.filter(
      (r) =>
        r.tenant_id === where.tenant_id &&
        r.organization_id === where.organization_id &&
        (r.purchase_date ?? r.created_at).getTime() <= asOf.getTime(),
    );
  };
  prisma.assets.findMany.mockImplementation(
    async ({ where }: { where: JRow }) => inCohort(where),
  );
  prisma.assets.count.mockImplementation(
    async ({ where }: { where: JRow }) => inCohort(where).length,
  );
  prisma.assets.groupBy.mockImplementation(
    async ({ where }: { where: JRow }) => {
      const groups = new Map<string | null, JRow[]>();
      for (const r of inCohort(where)) {
        groups.set(r.purchase_currency, [
          ...(groups.get(r.purchase_currency) ?? []),
          r,
        ]);
      }
      return [...groups].map(([currency, members]) => ({
        purchase_currency: currency,
        _count: { _all: members.length },
        _sum: {
          purchase_price: members.some((m) => m.purchase_price)
            ? members.reduce((s, m) => s.plus(m.purchase_price ?? 0), d('0'))
            : null,
        },
      }));
    },
  );
  // Journey facts behind the disposed and missing states.
  memTable(prisma.asset_disposals, [
    { ...ASJ_WHERE, id: 'disp-1', asset_id: 'a-disposed', state: 'DISPOSED' },
  ]);
  memTable(prisma.asset_disposal_evidence, [
    { ...ASJ_WHERE, disposal_id: 'disp-1' },
  ]);
  memTable(prisma.asset_disposal_corrections);
  memTable(prisma.asset_assignment_transitions, [
    {
      ...ASJ_WHERE,
      asset_id: 'a-missing',
      kind: 'LOST',
      outcome: 'APPLIED',
      created_at: new Date('2026-03-01T00:00:00Z'),
    },
  ]);
  memTable(prisma.maintenance_out_of_service);
  return { prisma, reports: new AssetJourneyReportsService(asjDb(prisma)) };
}

describe('BP-BLUEPRINT-0762-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const asOf = '2026-11-30T00:00:00Z';

  it('BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies', async () => {
    const { prisma, reports } = asjReportWorld();
    const register = await reports.register(asjFx.ACTOR, {
      organizationId: org,
      asOf,
    });
    // Exact as-of cohort: disposed and missing kept, the later acquisition absent.
    expect(register.cohort).toEqual({
      organizationId: org,
      asOf: new Date(asOf).toISOString(),
      total: 4,
    });
    expect(register.data.map((r) => [r.id, r.state])).toEqual([
      ['a-active', 'ACTIVE'],
      ['a-disposed', 'DISPOSED'],
      ['a-missing', 'MISSING'],
      ['a-incomplete', 'ACTIVE'],
    ]);
    // Missing values and the source version are explicit, never defaulted.
    const incomplete = register.data.find((r) => r.id === 'a-incomplete')!;
    expect(incomplete.purchaseCost).toBeNull();
    expect(incomplete.missing).toEqual([
      'purchase_date',
      'purchase_price',
      'purchase_currency',
    ]);
    expect(register.completeness).toEqual({
      rowsWithMissingFields: 1,
      sourceVersion: 'assets.custody_version',
    });
    expect(
      register.data.find((r) => r.id === 'a-missing')!.purchaseCost,
    ).toEqual({
      amount: '2000.0000',
      currency: 'NGN',
    });

    // Valuation: one partition per currency, never summed across currencies.
    const valuation = await reports.valuation(asjFx.ACTOR, {
      organizationId: org,
      asOf,
    });
    expect(valuation.partitions).toEqual([
      { currency: 'KES', assetCount: 2, recordedCost: '150.0000' },
      { currency: 'NGN', assetCount: 1, recordedCost: '2000.0000' },
    ]);
    expect(valuation.completeness).toEqual({ currencyMissingCount: 1 });
    expect(valuation.valuationStatus).toBe('POLICY_MISSING');
    expect(JSON.stringify(valuation)).not.toContain('2150');
    // Every cohort read carried the tenant and school-leaf predicate.
    for (const [args] of prisma.assets.findMany.mock.calls) {
      expect(args.where).toMatchObject(ASJ_WHERE);
    }

    // An unauthorized identity field is denied before any read.
    const reads = prisma.assets.findMany.mock.calls.length;
    await expect(
      reports.register(asjFx.ACTOR, {
        organizationId: org,
        asOf,
        fields: ['assetCode', 'holderEmail'],
      }),
    ).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
    });
    expect(prisma.assets.findMany.mock.calls.length).toBe(reads);
  });
});
