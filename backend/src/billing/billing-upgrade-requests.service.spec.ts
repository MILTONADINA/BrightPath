import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingUpgradeRequestsService', () => {
  let service: BillingUpgradeRequestsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    plan_upgrade_requests: {
      create: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      updateMany: jest.Mock;
    };
    tenants: { findMany: jest.Mock };
    plan_templates: { findMany: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      plan_upgrade_requests: {
        create: jest.fn().mockResolvedValue({ id: 'r-1' }),
        findFirst: jest.fn().mockResolvedValue({ id: 'r-1' }),
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'r-1', status: 'approved' }),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      tenants: { findMany: jest.fn().mockResolvedValue([]) },
      plan_templates: { findMany: jest.fn().mockResolvedValue([]) },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => Promise<unknown>) => run(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingUpgradeRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingUpgradeRequestsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('create forces tenant_id + requested_by from the JWT, never the body', async () => {
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(null);
    await service.create(U, {
      reason: 'need seats',
      requested_template_id: undefined,
    });
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(T);
    expect(data.requested_by).toBe(U);
    expect(data.status).toBe('pending');
  });

  it('create carries explicit plan/template/reason values through', async () => {
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(null);
    await service.create(U, {
      current_plan_id: 'plan-1',
      requested_template_id: 'tpl-1',
      reason: 'upgrade',
    });
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.current_plan_id).toBe('plan-1');
    expect(data.requested_template_id).toBe('tpl-1');
    expect(data.reason).toBe('upgrade');
  });

  it('create nulls plan/template/reason when omitted', async () => {
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(null);
    await service.create(U, {});
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.current_plan_id).toBeNull();
    expect(data.requested_template_id).toBeNull();
    expect(data.reason).toBeNull();
  });

  // R91: idempotency — a double-submit for the same target plan returns the
  // prior PENDING request instead of filing a duplicate the owner could
  // double-approve.
  it('create dedups a double-submit and returns the prior pending row (no second insert)', async () => {
    const prior = { id: 'r-existing', status: 'pending' };
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(prior);

    const res = await service.create(U, {
      current_plan_id: 'plan-1',
      requested_template_id: 'tpl-1',
    });

    expect(res).toEqual(prior);
    expect(prisma.plan_upgrade_requests.create).not.toHaveBeenCalled();
    const where = prisma.plan_upgrade_requests.findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(T);
    expect(where.status).toBe('pending');
    expect(where.requested_template_id).toBe('tpl-1');
    expect(where.current_plan_id).toBe('plan-1');
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.plan_upgrade_requests.findFirst.mock.invocationCallOrder[0],
    );
  });

  it('create dedups on the null-key (no plan/template) double-submit', async () => {
    const prior = { id: 'r-null', status: 'pending' };
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(prior);

    const res = await service.create(U, {});

    expect(res).toEqual(prior);
    expect(prisma.plan_upgrade_requests.create).not.toHaveBeenCalled();
    const where = prisma.plan_upgrade_requests.findFirst.mock.calls[0][0].where;
    expect(where.requested_template_id).toBeNull();
    expect(where.current_plan_id).toBeNull();
  });

  it('create throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.create(U, {})).rejects.toThrow(ForbiddenException);
  });

  it('listForOwner scopes to the JWT tenant, newest-first, and folds in tenant/template names', async () => {
    prisma.plan_upgrade_requests.findMany.mockResolvedValueOnce([
      {
        id: 'r-1',
        tenant_id: T,
        status: 'pending',
        reason: 'need seats',
        created_at: new Date('2026-01-02'),
        requested_template_id: 'tpl-1',
      },
      {
        id: 'r-2',
        tenant_id: T,
        status: 'approved',
        reason: null,
        created_at: new Date('2026-01-01'),
        requested_template_id: null,
      },
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: T, name: 'Acme School' },
    ]);
    prisma.plan_templates.findMany.mockResolvedValueOnce([
      { id: 'tpl-1', name: 'Pro Plan' },
    ]);

    const res = await service.listForOwner(U);

    expect(prisma.plan_upgrade_requests.findMany.mock.calls[0][0]).toEqual({
      where: { tenant_id: T },
      orderBy: { created_at: 'desc' },
      take: 500,
    });
    expect(res).toEqual([
      {
        id: 'r-1',
        status: 'pending',
        reason: 'need seats',
        created_at: new Date('2026-01-02'),
        tenant: { name: 'Acme School' },
        requested_template: { name: 'Pro Plan' },
      },
      {
        id: 'r-2',
        status: 'approved',
        reason: null,
        created_at: new Date('2026-01-01'),
        tenant: { name: 'Acme School' },
        requested_template: null,
      },
    ]);
  });

  it('listForOwner throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.listForOwner(U)).rejects.toThrow(ForbiddenException);
  });

  it('review approves a request scoped to the tenant', async () => {
    const res = await service.review(U, 'r-1', { action: 'approve' });
    expect(
      prisma.plan_upgrade_requests.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'r-1',
      tenant_id: T,
    });
    const data = prisma.plan_upgrade_requests.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('approved');
    expect(data.reviewed_by).toBe(U);
    expect(res.status).toBe('approved');
  });

  it('review maps reject action to rejected status', async () => {
    await service.review(U, 'r-1', { action: 'reject' });
    expect(
      prisma.plan_upgrade_requests.updateMany.mock.calls[0][0].data.status,
    ).toBe('rejected');
  });

  it('review 404s a request from another tenant', async () => {
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.review(U, 'r-x', { action: 'approve' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.plan_upgrade_requests.updateMany).not.toHaveBeenCalled();
  });

  // Locking: review must be a compare-and-set on status='pending'. A request
  // already decided (approved/rejected) — re-approve, un-approve, resurrect —
  // must 409 via updateMany count===0, never silently flip the terminal status.
  it('review guards the update on status=pending (compare-and-set)', async () => {
    await service.review(U, 'r-1', { action: 'approve' });
    expect(
      prisma.plan_upgrade_requests.updateMany.mock.calls[0][0].where,
    ).toEqual({ id: 'r-1', tenant_id: T, status: 'pending' });
  });

  it('review 409s an already-reviewed request instead of re-flipping it', async () => {
    // Row exists in-tenant (findFirst hits) but is no longer pending, so the
    // guarded updateMany matches nothing.
    prisma.plan_upgrade_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.review(U, 'r-1', { action: 'approve' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.plan_upgrade_requests.findUnique).not.toHaveBeenCalled();
  });

  it('uses the request tenant snapshot without re-reading a mutable profile', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 'stale' });
    await service.review(U, 'r-1', { action: 'approve' }, T);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.plan_upgrade_requests.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'r-1', tenant_id: T });
  });
});
