import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceProcurementService } from './finance-procurement.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceProcurementService', () => {
  let service: FinanceProcurementService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      purchase_requisitions: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'r-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'r-1', title: 'X' }),
      },
      purchase_orders: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      suppliers: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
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
      .mockResolvedValueOnce(2);
    prisma.purchase_orders.count.mockResolvedValueOnce(5);
    prisma.suppliers.count.mockResolvedValueOnce(7);
    expect(await service.stats(U)).toEqual({
      pendingRequisitions: 3,
      approvedRequisitions: 2,
      activePOs: 5,
      suppliers: 7,
    });
  });

  it('listRequisitions maps + clamps the limit', async () => {
    prisma.purchase_requisitions.findMany.mockResolvedValueOnce([
      {
        id: 'r1',
        tenant_id: T,
        title: 'Books',
        category: 'supplies',
        estimated_cost: 5000,
        priority: 'high',
        status: 'pending',
      },
    ]);
    const res = await service.listRequisitions(U, 9999);
    expect(res[0]).toMatchObject({
      id: 'r1',
      estimated_cost: 5000,
      priority: 'high',
    });
    expect(prisma.purchase_requisitions.findMany.mock.calls[0][0].take).toBe(
      200,
    );
  });

  it('createRequisition sets tenant + requested_by + pending', async () => {
    // No recent duplicate -> the create path runs (idempotency backstop).
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
    await service.createRequisition(U, {
      title: 'Books',
      category: 'supplies',
      estimated_cost: 5000,
      priority: 'normal',
    });
    expect(
      prisma.purchase_requisitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      title: 'Books',
      category: 'supplies',
      status: 'pending',
      requested_by: U,
    });
  });

  it('createRequisition returns the prior pending row on a recent duplicate (no double-create)', async () => {
    // A double-submit of the same pending requisition within the window must
    // return the existing row and NOT insert a second requisition.
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce({
      id: 'r-prior',
      tenant_id: T,
      title: 'Books',
      category: 'supplies',
      estimated_cost: 5000,
      status: 'pending',
    });
    const res = await service.createRequisition(U, {
      title: 'Books',
      category: 'supplies',
      estimated_cost: 5000,
      priority: 'normal',
    });
    expect(res.id).toBe('r-prior');
    // The dedup lookup keys on tenant + requester + title + cost + pending.
    expect(
      prisma.purchase_requisitions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      requested_by: U,
      title: 'Books',
      estimated_cost: 5000,
      status: 'pending',
    });
    expect(prisma.purchase_requisitions.create).not.toHaveBeenCalled();
  });

  it('updateRequisitionStatus stamps approver on approval + 404s', async () => {
    await service.updateRequisitionStatus(U, 'r-1', { status: 'approved' });
    const data = prisma.purchase_requisitions.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('approved');
    expect(data.approved_by).toBe(U);
    expect(data.approved_at).toBeInstanceOf(Date);
    prisma.purchase_requisitions.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.updateRequisitionStatus(U, 'r-x', { status: 'rejected' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('updateRequisitionStatus 404s if the row vanished post-update', async () => {
    prisma.purchase_requisitions.updateMany.mockResolvedValueOnce({ count: 1 });
    prisma.purchase_requisitions.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.updateRequisitionStatus(U, 'r-1', { status: 'pending' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejected status does not stamp an approver', async () => {
    await service.updateRequisitionStatus(U, 'r-1', { status: 'rejected' });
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
        total_amount: 9000,
        status: 'pending',
        order_date: null,
        expected_delivery: null,
      },
    ]);
    prisma.suppliers.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'Acme' },
    ]);
    const res = await service.listOrders(U);
    expect(res[0]).toMatchObject({
      po_number: 'PO1',
      total_amount: 9000,
      suppliers: { name: 'Acme' },
    });
    // suppliers resolved by the supplier_ids present, scoped to tenant.
    expect(prisma.suppliers.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['s1'] },
      tenant_id: T,
    });
  });

  it('listOrders renders null supplier block when supplier_id is absent', async () => {
    prisma.purchase_orders.findMany.mockResolvedValueOnce([
      {
        id: 'o2',
        tenant_id: T,
        po_number: 'PO2',
        supplier_id: null,
        total_amount: 100,
        status: 'pending',
        order_date: null,
        expected_delivery: null,
      },
    ]);
    const res = await service.listOrders(U);
    expect(res[0].suppliers).toBeNull();
    // No supplier_ids -> no lookup issued.
    expect(prisma.suppliers.findMany).not.toHaveBeenCalled();
  });

  it('listSuppliers maps its shape', async () => {
    prisma.suppliers.findMany.mockResolvedValueOnce([
      { id: 's1', tenant_id: T, name: 'Acme', rating: 4.5, is_active: true },
    ]);
    expect((await service.listSuppliers(U))[0]).toMatchObject({
      name: 'Acme',
      rating: 4.5,
      is_active: true,
    });
  });

  it('degrades / guards without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect((await service.stats(U)).suppliers).toBe(0);
    expect(await service.listRequisitions(U)).toEqual([]);
    expect(await service.listOrders(U)).toEqual([]);
    expect(await service.listSuppliers(U)).toEqual([]);
    await expect(
      service.createRequisition(U, {
        title: 't',
        category: 'c',
        estimated_cost: 1,
        priority: 'low',
      }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateRequisitionStatus(U, 'r', { status: 'approved' }),
    ).rejects.toThrow(ForbiddenException);
  });
});
