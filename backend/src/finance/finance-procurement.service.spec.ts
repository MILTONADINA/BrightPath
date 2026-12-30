import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FinanceProcurementService } from './finance-procurement.service';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { Prisma } from '@prisma/client';
import * as asjCtx from '../assets/journeys/asj-context.helper';
import * as asjFx from '../assets/journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyAcquisitionService } from '../assets/journeys/asj-acquisition.service';

const U = 'user-1';
const T = 'tenant-1';
const REQUEST_ID = '11111111-1111-4111-8111-111111111111';
const SCHOOL: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['org-1'],
};
const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

describe('FinanceProcurementService', () => {
  let service: FinanceProcurementService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      },
      purchase_requisitions: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'r-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'r-1', title: 'X' }),
      },
      idempotency_keys: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      purchase_orders: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { total_amount: '0.00' } }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      $queryRaw: jest
        .fn()
        .mockImplementation((sql: { strings: string[] }) =>
          sql.strings.join('').includes('to_jsonb(req)')
            ? [{ id: 'r-1', unit_code: 'KES' }]
            : [{ days: null }],
        ),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
      suppliers: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    prisma.$transaction.mockImplementation(async (work: (tx: any) => unknown) =>
      work(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceProcurementService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceProcurementService);
  });

  afterEach(() => jest.clearAllMocks());

  it('stats aggregates the four counters', async () => {
    prisma.purchase_requisitions.count
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(0);
    prisma.purchase_orders.count.mockResolvedValueOnce(5);
    prisma.suppliers.count.mockResolvedValueOnce(7);
    prisma.purchase_requisitions.groupBy = jest.fn().mockResolvedValue([]);
    expect(await service.stats(U, TENANT_WIDE)).toEqual({
      pendingRequisitions: 3,
      approvedRequisitions: 2,
      activePOs: 5,
      suppliers: 7,
      creationCurrency: 'KES',
      monthlySpendByCurrency: [],
      unmeasuredMonthlyOrders: 0,
      avgApprovalDays: null,
      topCategory: null,
      totalRequisitions: 0,
    });
  });

  it('listRequisitions maps + clamps the limit', async () => {
    prisma.purchase_requisitions.findMany.mockResolvedValueOnce([
      {
        id: 'r1',
        tenant_id: T,
        title: 'Books',
        category: 'supplies',
        estimated_cost: '5000.00',
        priority: 'high',
        status: 'pending',
      },
    ]);
    const res = await service.listRequisitions(U, 9999, TENANT_WIDE);
    expect(res.data[0]).toMatchObject({
      id: 'r1',
      estimated_cost: '5000.00',
      priority: 'high',
    });
    expect(prisma.purchase_requisitions.findMany.mock.calls[0][0].take).toBe(
      101,
    );
    expect(prisma.purchase_requisitions.findMany.mock.calls[0][0].omit).toEqual(
      { currency: true },
    );
  });

  it('listRequisitions returns one bounded page with a stable continuation (INV-TRUTH-022)', async () => {
    const rows = [1, 2, 3].map((i) => ({
      id: `r${i}`,
      tenant_id: T,
      title: 'Books',
      category: 'supplies',
      estimated_cost: '1.00',
      priority: 'normal',
      status: 'pending',
      created_at: new Date(2026, 0, i),
    }));
    prisma.purchase_requisitions.findMany.mockResolvedValueOnce(rows);
    prisma.purchase_requisitions.count.mockResolvedValueOnce(3);
    const res = await service.listRequisitions(U, 2, TENANT_WIDE);
    expect(
      prisma.purchase_requisitions.findMany.mock.calls[0][0],
    ).toMatchObject({
      take: 3,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    expect(res.data.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(res.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    expect(res.meta.nextCursor).toEqual(expect.any(String));

    await service.listRequisitions(
      U,
      2,
      TENANT_WIDE,
      res.meta.nextCursor as string,
    );
    expect(
      prisma.purchase_requisitions.findMany.mock.calls[1][0],
    ).toMatchObject({
      cursor: { id: 'r3' },
      skip: 0,
    });
  });

  it('listRequisitions exposes an applied row unit without relabelling a legacy null', async () => {
    prisma.purchase_requisitions.findMany.mockResolvedValueOnce([
      {
        id: 'r1',
        tenant_id: T,
        title: 'Books',
        category: 'supplies',
        estimated_cost: '12.34',
      },
      {
        id: 'r2',
        tenant_id: T,
        title: 'Legacy',
        category: 'supplies',
        estimated_cost: '1.00',
      },
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([
      { id: 'r1', unit_code: 'NGN' },
      { id: 'r2', unit_code: null },
    ]);

    const rows = await service.listRequisitions(U, 20, TENANT_WIDE);

    expect(rows.data.map((row) => row.currency)).toEqual(['NGN', null]);
    const sql = prisma.$queryRaw.mock.calls[0][0];
    expect(sql.strings.join('')).toContain('to_jsonb(req)->>');
    expect(sql.strings.join('')).not.toMatch(/\b(?:req\.)?currency\b/);
  });

  it('createRequisition sets tenant + requested_by + pending', async () => {
    // No recent duplicate -> the create path runs (idempotency backstop).
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
    const result = await service.createRequisition(
      U,
      {
        client_request_id: REQUEST_ID,
        title: 'Books',
        category: 'supplies',
        estimated_cost: '5000.00',
        priority: 'normal',
      },
      TENANT_WIDE,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw.mock.calls[0][0].strings.join('')).toContain(
      'pg_advisory_xact_lock',
    );
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw.mock.calls[0][0].strings.join('')).toContain(
      'to_jsonb(req)->>',
    );
    expect(
      prisma.purchase_requisitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      title: 'Books',
      category: 'supplies',
      status: 'pending',
      requested_by: U,
      organization_id: null,
    });
    expect(
      prisma.purchase_requisitions.create.mock.calls[0][0].data,
    ).not.toHaveProperty('currency');
    expect(result.currency).toBe('KES');
  });

  it('replays one durable client request and rejects changed payload reuse', async () => {
    const first = await service.createRequisition(
      U,
      {
        client_request_id: REQUEST_ID,
        title: 'Books',
        category: 'supplies',
        estimated_cost: '5000.00',
        priority: 'normal',
      },
      TENANT_WIDE,
    );
    const reservation = prisma.idempotency_keys.create.mock.calls[0][0].data;
    prisma.idempotency_keys.findUnique.mockResolvedValue({
      ...reservation,
      response: reservation.response,
    });
    prisma.purchase_requisitions.findFirst.mockResolvedValue({
      id: 'r-prior',
      tenant_id: T,
      title: 'Books',
      category: 'supplies',
      estimated_cost: '5000.00',
      status: 'pending',
    });
    const res = await service.createRequisition(
      U,
      {
        client_request_id: REQUEST_ID,
        title: 'Books',
        category: 'supplies',
        estimated_cost: '5000.00',
        priority: 'normal',
      },
      TENANT_WIDE,
    );
    expect(res.id).toBe('r-prior');
    expect(first.id).toBe('r-1');
    // The replay lookup carries the tenant predicate (INV-TENANCY-001).
    expect(prisma.idempotency_keys.findUnique).toHaveBeenCalledWith({
      where: { key: reservation.key, tenant_id: T },
    });
    expect(prisma.purchase_requisitions.create).toHaveBeenCalledTimes(1);
    await expect(
      service.createRequisition(
        U,
        {
          client_request_id: REQUEST_ID,
          title: 'Changed',
          category: 'supplies',
          estimated_cost: '5000.00',
          priority: 'normal',
        },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('fails requisition creation closed when row currency is not deployed', async () => {
    const missingColumn = Object.assign(
      new Error('The column `purchase_requisitions.currency` does not exist'),
      { code: 'P2022' },
    );
    prisma.$queryRaw.mockRejectedValueOnce(missingColumn);

    const failure = await service
      .createRequisition(
        U,
        {
          client_request_id: REQUEST_ID,
          title: 'Books',
          category: 'supplies',
          estimated_cost: '5000.00',
          priority: 'normal',
        },
        TENANT_WIDE,
      )
      .catch((error) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure.message).toContain(
      '20260825110000_procurement_row_currency.sql',
    );
    // The insert and schema probe share one transaction. The probe failure
    // rolls that insert back; no durable idempotency outcome is recorded.
    expect(prisma.purchase_requisitions.create).toHaveBeenCalledTimes(1);
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus stamps approver on approval (from pending)', async () => {
    // Pre-read status, then the post-update fetch (both findFirst).
    prisma.purchase_requisitions.findFirst
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ id: 'r-1', title: 'X', status: 'approved' });
    await service.updateRequisitionStatus(
      U,
      'r-1',
      { status: 'approved' },
      TENANT_WIDE,
    );
    const call = prisma.purchase_requisitions.updateMany.mock.calls[0][0];
    expect(call.data.status).toBe('approved');
    expect(call.data.approved_by).toBe(U);
    expect(call.data.approved_at).toBeInstanceOf(Date);
    // Compare-and-set: the where must pin the read status so concurrent PATCHes
    // can't both win.
    expect(call.where.status).toBe('pending');
  });

  it('INV-AUTHZ-023: rejects a direct pending-to-completed approval bypass', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      status: 'pending',
      requested_by: 'different-requester',
      approved_by: null,
      approved_at: null,
    });

    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'completed' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.purchase_requisitions.updateMany).not.toHaveBeenCalled();
  });

  it('R66: updateRequisitionStatus blocks the requester approving their OWN requisition (SoD)', async () => {
    // Pre-read returns requested_by === the approver → self-approval.
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      status: 'pending',
      requested_by: U,
    });
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'approved' },
        TENANT_WIDE,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.purchase_requisitions.updateMany).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus 409s on a concurrent status change (compare-and-set miss)', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      status: 'pending',
    });
    // Another PATCH won the race → status no longer 'pending' → count 0.
    prisma.purchase_requisitions.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'approved' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('updateRequisitionStatus 404s when the requisition is not in the tenant', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-x',
        { status: 'rejected' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(NotFoundException);
    // No write may run after a failed pre-read.
    expect(prisma.purchase_requisitions.updateMany).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus rejects re-approving an already-approved requisition', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      status: 'approved',
    });
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'approved' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.purchase_requisitions.updateMany).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus rejects driving a terminal requisition back to pending', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      status: 'rejected',
    });
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'pending' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.purchase_requisitions.updateMany).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus 404s if the row vanished post-update', async () => {
    prisma.purchase_requisitions.findFirst
      .mockResolvedValueOnce({ status: 'pending' }) // pre-read
      .mockResolvedValueOnce(null); // post-update fetch miss
    prisma.purchase_requisitions.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(
      service.updateRequisitionStatus(
        U,
        'r-1',
        { status: 'rejected' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejected status does not stamp an approver', async () => {
    prisma.purchase_requisitions.findFirst
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ id: 'r-1', title: 'X', status: 'rejected' });
    await service.updateRequisitionStatus(
      U,
      'r-1',
      { status: 'rejected' },
      TENANT_WIDE,
    );
    expect(
      prisma.purchase_requisitions.updateMany.mock.calls[0][0].data,
    ).not.toHaveProperty('approved_by');
  });

  it('listOrders attaches the resolved supplier name (real backend shape)', async () => {
    // Real purchase_orders row: scalar supplier_id only, NO nested relation.
    prisma.purchase_orders.findMany.mockResolvedValueOnce([
      {
        id: 'o1',
        tenant_id: T,
        po_number: 'PO1',
        supplier_id: 's1',
        total_amount: '9000.00',
        status: 'pending',
        order_date: null,
        expected_delivery: null,
      },
    ]);
    prisma.suppliers.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'Acme' },
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'o1', unit_code: 'GHS' }]);
    const res = await service.listOrders(U, TENANT_WIDE);
    expect(res[0]).toMatchObject({
      po_number: 'PO1',
      total_amount: '9000.00',
      currency: 'GHS',
      suppliers: { name: 'Acme' },
    });
    // suppliers resolved by the supplier_ids present, scoped to tenant.
    expect(prisma.suppliers.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['s1'] },
      tenant_id: T,
    });
    expect(prisma.purchase_orders.findMany.mock.calls[0][0].omit).toEqual({
      currency: true,
    });
  });

  it('listOrders renders null supplier block when supplier_id is absent', async () => {
    prisma.purchase_orders.findMany.mockResolvedValueOnce([
      {
        id: 'o2',
        tenant_id: T,
        po_number: 'PO2',
        supplier_id: null,
        total_amount: '100.00',
        status: 'pending',
        order_date: null,
        expected_delivery: null,
      },
    ]);
    const res = await service.listOrders(U, TENANT_WIDE);
    expect(res[0].suppliers).toBeNull();
    // No supplier_ids -> no lookup issued.
    expect(prisma.suppliers.findMany).not.toHaveBeenCalled();
  });

  it('listSuppliers maps its shape', async () => {
    prisma.suppliers.findMany.mockResolvedValueOnce([
      { id: 's1', tenant_id: T, name: 'Acme', rating: 4.5, is_active: true },
    ]);
    expect((await service.listSuppliers(U, TENANT_WIDE))[0]).toMatchObject({
      name: 'Acme',
      rating: 4.5,
      is_active: true,
    });
  });

  it('applies the authorizing same-row school scope to every procurement read', async () => {
    await service.listRequisitions(U, 20, SCHOOL);
    await service.listOrders(U, SCHOOL);
    await service.listSuppliers(U, SCHOOL);
    expect(
      prisma.purchase_requisitions.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: { in: ['org-1'] },
    });
    expect(prisma.purchase_orders.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: { in: ['org-1'] },
    });
    expect(prisma.suppliers.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: { in: ['org-1'] },
    });
  });

  it('delegates currency stamping to the database and returns its stored unit', async () => {
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
    const result = await service.createRequisition(
      U,
      {
        client_request_id: REQUEST_ID,
        organization_id: 'org-1',
        title: 'Books',
        category: 'supplies',
        estimated_cost: '12.34',
        priority: 'normal',
      },
      SCHOOL,
    );
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: T },
      select: { id: true },
    });
    expect(
      prisma.purchase_requisitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: 'org-1',
      estimated_cost: '12.34',
    });
    expect(
      prisma.purchase_requisitions.create.mock.calls[0][0].data,
    ).not.toHaveProperty('currency');
    expect(result.currency).toBe('KES');
  });

  it('rejects an organization outside the same authorizing role row', async () => {
    await expect(
      service.createRequisition(
        U,
        {
          client_request_id: REQUEST_ID,
          organization_id: 'org-2',
          title: 'Books',
          category: 'supplies',
          estimated_cost: '12.34',
          priority: 'normal',
        },
        SCHOOL,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.purchase_requisitions.create).not.toHaveBeenCalled();
  });

  it('fails closed when a tenant read lacks organization-scope evidence', async () => {
    await expect(service.listRequisitions(U)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.listOrders(U)).rejects.toThrow(ForbiddenException);
    await expect(service.listSuppliers(U)).rejects.toThrow(ForbiddenException);
  });

  it('degrades / guards without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect((await service.stats(U, TENANT_WIDE)).suppliers).toBe(0);
    expect((await service.listRequisitions(U, 20, TENANT_WIDE)).data).toEqual(
      [],
    );
    expect(await service.listOrders(U, TENANT_WIDE)).toEqual([]);
    expect(await service.listSuppliers(U, TENANT_WIDE)).toEqual([]);
    await expect(
      service.createRequisition(
        U,
        {
          client_request_id: REQUEST_ID,
          title: 't',
          category: 'c',
          estimated_cost: '1.00',
          priority: 'low',
        },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateRequisitionStatus(
        U,
        'r',
        { status: 'approved' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('BP-BLUEPRINT-0757-001', () => {
  type Row = Record<string, any>;
  /** Stateful receipt store over the journey fake: rows persist across calls. */
  function receiptStore() {
    const prisma = asjFx.makeFakePrisma();
    const receipts: Row[] = [];
    const lines: Row[] = [];
    const commitment = {
      id: 'commit-20',
      unit: 'box',
      quantity: new Prisma.Decimal('20'),
      order_ref: 'PO-20',
      amount: new Prisma.Decimal('400'),
      currency: 'KES',
    };
    prisma.purchase_commitments.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        where.id === commitment.id &&
        where.tenant_id === asjFx.TENANT &&
        where.organization_id === asjFx.SCHOOL
          ? commitment
          : null,
    );
    prisma.asset_receipts.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        receipts.find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id &&
            (where.intent_id
              ? r.intent_id === where.intent_id
              : r.commitment_id === where.commitment_id &&
                r.delivery_ref === where.delivery_ref),
        ) ?? null,
    );
    prisma.asset_receipts.findMany.mockImplementation(
      async ({ where }: { where: Row }) =>
        receipts.filter((r) => r.commitment_id === where.commitment_id),
    );
    prisma.asset_receipts.create.mockImplementation(
      async ({ data }: { data: Row }) => {
        const row = { id: `receipt-${receipts.length + 1}`, ...data };
        receipts.push(row);
        return row;
      },
    );
    prisma.asset_receipt_lines.createMany.mockImplementation(
      async ({ data }: { data: Row[] }) => {
        lines.push(...data);
        return { count: data.length };
      },
    );
    prisma.asset_receipt_lines.findMany.mockImplementation(
      async ({ where }: { where: Row }) =>
        lines.filter((l) => l.receipt_id === where.receipt_id),
    );
    prisma.asset_receipt_lines.aggregate.mockImplementation(
      async ({ where }: { where: Row }) => {
        const ids: string[] = where.receipt_id.in;
        const sum = lines
          .filter((l) => l.line_kind === where.line_kind)
          .filter((l) => ids.includes(l.receipt_id))
          .reduce((acc, l) => acc.plus(l.quantity), new Prisma.Decimal(0));
        return { _sum: { quantity: lines.length ? sum : null } };
      },
    );
    return { prisma, receipts, lines, commitment };
  }
  const kinds = (rows: Row[]) =>
    rows.map((l) => [l.line_kind, l.quantity.toString(), l.reason ?? null]);
  let scopeSpy: jest.SpyInstance;
  beforeEach(() => {
    scopeSpy = jest
      .spyOn(asjCtx, 'resolveJourneyScope')
      .mockResolvedValue(asjFx.SCOPE);
  });
  afterEach(() => scopeSpy.mockRestore());

  it('BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment', async () => {
    const { prisma, receipts, lines, commitment } = receiptStore();
    const service = new AssetJourneyAcquisitionService(
      prisma as unknown as PrismaService,
    );
    const delivery = (
      intent: string,
      deliveryRef: string,
      deliveredQuantity: string,
    ) => ({
      organizationId: asjFx.SCHOOL,
      intent_id: intent,
      commitmentId: commitment.id,
      deliveryRef,
      deliveredQuantity,
      unit: 'box',
      receivedAt: '2026-11-10T08:00:00Z',
    });

    // First delivery: 12 of the 20 committed units, inspected and accepted.
    const first = await service.recordReceipt(
      asjFx.ACTOR,
      delivery(asjFx.INTENT, 'DN-1', '12'),
    );
    expect(first.replayed).toBe(false);
    expect(first.receipt).toMatchObject({
      commitment_id: commitment.id,
      delivery_ref: 'DN-1',
      order_ref: 'PO-20',
      inspected_by: asjFx.ACTOR,
    });
    expect(kinds(first.lines)).toEqual([['ACCEPTED', '12', null]]);

    // The same delivery note again (a new intent): the same receipt returns.
    const duplicate = await service.recordReceipt(
      asjFx.ACTOR,
      delivery(asjFx.INTENT_2, 'DN-1', '12'),
    );
    expect(duplicate.replayed).toBe(true);
    expect(duplicate.receipt.id).toBe(first.receipt.id);
    expect(receipts).toHaveLength(1);

    // A later delivery of 10 when only 8 remain: 8 accepted, 2 refused with a reason.
    const excess = await service.recordReceipt(
      asjFx.ACTOR,
      delivery('99999999-9999-4999-8999-999999999999', 'DN-2', '10'),
    );
    expect(excess.replayed).toBe(false);
    expect(excess.receipt).toMatchObject({
      delivery_ref: 'DN-2',
      order_ref: 'PO-20',
    });
    expect(kinds(excess.lines)).toEqual([
      ['ACCEPTED', '8', null],
      ['REFUSED', '2', 'EXCESS_OVER_COMMITMENT'],
    ]);
    expect(receipts).toHaveLength(2);
    expect(lines.every((l) => l.unit === 'box')).toBe(true);
    // Every receipt write is scoped by tenant and school leaf.
    for (const row of [...receipts, ...lines]) {
      expect(row).toMatchObject({
        tenant_id: asjFx.TENANT,
        organization_id: asjFx.SCHOOL,
      });
    }

    // The commitment is unchanged and nothing reads or writes payment state.
    expect(commitment.quantity.toString()).toBe('20');
    expect(asjFx.writesTo(prisma, 'purchase_commitments')).toBe(0);
    expect(asjFx.writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(prisma.purchase_orders.findFirst).not.toHaveBeenCalled();
    expect(prisma.purchase_orders.findMany).not.toHaveBeenCalled();
    expect(asjFx.writesTo(prisma, 'purchase_requisitions')).toBe(0);
    // Identity, custody and assignment are later, separate stages.
    for (const model of [
      'assets',
      'asset_reservations',
      'asset_handovers',
    ] as const) {
      expect(asjFx.writesTo(prisma, model)).toBe(0);
    }
    expect(
      JSON.stringify([...receipts, ...lines]).match(
        /payment_status|paid_at|settlement_id/,
      ),
    ).toBeNull();
  });
});
