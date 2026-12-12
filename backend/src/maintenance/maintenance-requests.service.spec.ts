import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { PrismaService } from '../prisma/prisma.service';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { hashAssetRef } from '../assets/asset-model-signals.helper';

describe('MaintenanceRequestsService', () => {
  let service: MaintenanceRequestsService;

  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue({ id: 'assignee' }), // in-tenant
    },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    maintenance_requests: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaintenanceRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaintenanceRequestsService);
  });

  afterEach(() => jest.clearAllMocks());

  // A tenant-wide admin in a one-school tenant.
  const withTenant = () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.organizations.findMany.mockResolvedValue([
      { id: 'school-1', parent_organization_id: null },
    ]);
  };
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  it('is defined', () => expect(service).toBeDefined());

  describe('stats', () => {
    it('returns zeros when the user has no tenant', async () => {
      noTenant();
      expect(await service.stats('u1')).toEqual({
        pending: 0,
        inProgress: 0,
        completedThisMonth: 0,
        urgent: 0,
      });
      expect(prisma.maintenance_requests.count).not.toHaveBeenCalled();
    });

    it('aggregates tenant-scoped counters', async () => {
      withTenant();
      prisma.maintenance_requests.count
        .mockResolvedValueOnce(4) // pending
        .mockResolvedValueOnce(2) // inProgress
        .mockResolvedValueOnce(7) // completedThisMonth
        .mockResolvedValueOnce(1); // urgent
      const res = await service.stats('u1');
      expect(res).toEqual({
        pending: 4,
        inProgress: 2,
        completedThisMonth: 7,
        urgent: 1,
      });
      // urgent excludes closed statuses
      const urgentCall = prisma.maintenance_requests.count.mock.calls[3][0];
      expect(urgentCall.where).toMatchObject({
        tenant_id: 'tenant-1',
        priority: 'urgent',
        status: { notIn: ['completed', 'cancelled'] },
      });
      const completedCall = prisma.maintenance_requests.count.mock.calls[2][0];
      expect(completedCall.where.completed_at.gte).toBeInstanceOf(Date);
    });
  });

  describe('list', () => {
    it('returns [] with no tenant', async () => {
      noTenant();
      expect(await service.list('u1')).toEqual({
        data: [],
        meta: { total: 0, limit: 30, hasMore: false, nextCursor: null },
      });
      expect(prisma.maintenance_requests.findMany).not.toHaveBeenCalled();
    });

    it('caps the take at MAX_TAKE and scopes by tenant', async () => {
      withTenant();
      prisma.maintenance_requests.findMany.mockResolvedValue([{ id: 'r1' }]);
      await service.list('u1', 9999);
      const arg = prisma.maintenance_requests.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.take).toBe(101);
      expect(arg.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    });

    it('honours a smaller limit', async () => {
      withTenant();
      prisma.maintenance_requests.findMany.mockResolvedValue([]);
      await service.list('u1', 10);
      expect(prisma.maintenance_requests.findMany.mock.calls[0][0].take).toBe(
        11,
      );
    });
  });

  describe('findOne', () => {
    it('throws NotFound when no tenant', async () => {
      noTenant();
      await expect(service.findOne('u1', 'r1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws NotFound when the row is not in the tenant', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue(null);
      await expect(service.findOne('u1', 'r1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.maintenance_requests.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 'tenant-1' },
      });
    });

    it('returns the row when found', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({ id: 'r1' });
      expect(await service.findOne('u1', 'r1')).toEqual({ id: 'r1' });
    });
  });

  describe('create', () => {
    it('throws when the user has no tenant', async () => {
      noTenant();
      await expect(
        service.create('u1', {
          title: 't',
          category: 'c',
          priority: 'normal',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stamps tenant_id + reported_by from the caller', async () => {
      withTenant();
      prisma.maintenance_requests.create.mockResolvedValue({ id: 'new' });
      await service.create('u1', {
        title: 'Broken door',
        description: 'd',
        category: 'carpentry',
        priority: 'high',
        location: 'Block A',
      });
      expect(prisma.maintenance_requests.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          // Feature 59 FR-006: no asset reference supplied, so none is bound.
          asset_id: null,
          title: 'Broken door',
          description: 'd',
          category: 'carpentry',
          priority: 'high',
          location: 'Block A',
          reported_by: 'u1',
        },
      });
    });

    it('nulls optional fields when omitted', async () => {
      withTenant();
      prisma.maintenance_requests.create.mockResolvedValue({ id: 'new' });
      await service.create('u1', {
        title: 't',
        category: 'c',
        priority: 'low',
      });
      const data = prisma.maintenance_requests.create.mock.calls[0][0].data;
      expect(data.description).toBeNull();
      expect(data.location).toBeNull();
    });
  });

  describe('update', () => {
    it('re-asserts ownership (throws if not in tenant)', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue(null);
      await expect(
        service.update('u1', 'r1', { notes: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.maintenance_requests.update).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant assigned_to profile (IDOR guard)', async () => {
      const { BadRequestException } = require('@nestjs/common');
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.profiles.findFirst.mockResolvedValue(null); // foreign-tenant profile
      await expect(
        service.update('u1', 'r1', { assigned_to: 'profile-of-tenant-B' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.maintenance_requests.update).not.toHaveBeenCalled();
    });

    it('sets started_at when moving to in_progress', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.maintenance_requests.update.mockResolvedValue({ id: 'r1' });
      await service.update('u1', 'r1', { status: 'in_progress' });
      const data = prisma.maintenance_requests.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('in_progress');
      expect(data.started_at).toBeInstanceOf(Date);
      expect(data.completed_at).toBeUndefined();
    });

    // FR-006 (BP-BLUEPRINT-0752-001): a PATCH can no longer complete a work order;
    // completed_at is stamped only by the inspected completion path.
    it('refuses a PATCH to completed (completion needs an inspected acceptance)', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({ id: 'r1' });
      await expect(
        service.update('u1', 'r1', { status: 'completed' }),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
      });
      expect(prisma.maintenance_requests.updateMany).not.toHaveBeenCalled();
    });

    it('does not reset started_at when in_progress is retried', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({
        id: 'r1',
        status: 'in_progress',
        started_at: new Date('2026-06-01T08:00:00Z'),
      });
      prisma.maintenance_requests.update.mockResolvedValue({ id: 'r1' });

      await service.update('u1', 'r1', { status: 'in_progress' });

      const data = prisma.maintenance_requests.updateMany.mock.calls[0][0].data;
      expect(data.started_at).toBeUndefined();
    });

    // FR-006: a retried PATCH to completed is refused the same way; the first
    // completion's completed_at is never rewritten by this path.
    it('refuses a retried PATCH to an already completed work order (FR-006)', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({
        id: 'r1',
        status: 'completed',
        completed_at: new Date('2026-05-31T16:00:00Z'),
      });
      await expect(
        service.update('u1', 'r1', { status: 'completed' }),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
      });
      expect(prisma.maintenance_requests.updateMany).not.toHaveBeenCalled();
    });

    // Terminal state-machine guard: a completed/cancelled request cannot be
    // reopened to a non-terminal status via the generic PATCH — that would
    // resurrect it into the pending/overdue dashboards while completed_at stays
    // stamped.
    it('refuses to reopen a completed request to pending', async () => {
      const { BadRequestException } = require('@nestjs/common');
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({
        id: 'r1',
        status: 'completed',
      });
      await expect(
        service.update('u1', 'r1', { status: 'pending' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.maintenance_requests.update).not.toHaveBeenCalled();
    });

    it('refuses to reopen a cancelled request to in_progress', async () => {
      const { BadRequestException } = require('@nestjs/common');
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({
        id: 'r1',
        status: 'cancelled',
      });
      await expect(
        service.update('u1', 'r1', { status: 'in_progress' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.maintenance_requests.update).not.toHaveBeenCalled();
    });

    it('allows benign non-status edits on a completed request', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({
        id: 'r1',
        status: 'completed',
      });
      prisma.maintenance_requests.update.mockResolvedValue({ id: 'r1' });
      await service.update('u1', 'r1', { notes: 'follow-up done' });
      expect(prisma.maintenance_requests.updateMany).toHaveBeenCalled();
    });

    it('applies arbitrary field updates and bumps updated_at', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.profiles.findFirst.mockResolvedValue({ id: 'staff-1' }); // in-tenant assignee
      prisma.maintenance_requests.update.mockResolvedValue({ id: 'r1' });
      await service.update('u1', 'r1', {
        title: 'new',
        description: 'd',
        category: 'c',
        priority: 'urgent',
        location: 'L',
        assigned_to: 'staff-1',
        notes: 'called contractor',
      });
      const data = prisma.maintenance_requests.updateMany.mock.calls[0][0].data;
      expect(data).toMatchObject({
        title: 'new',
        description: 'd',
        category: 'c',
        priority: 'urgent',
        location: 'L',
        assigned_to: 'staff-1',
        notes: 'called contractor',
      });
      expect(data.updated_at).toBeInstanceOf(Date);
    });

    it('rejects a stale status write after another request completed the work order', async () => {
      withTenant();
      prisma.maintenance_requests.findFirst
        .mockResolvedValueOnce({ id: 'r1', status: 'in_progress' })
        .mockResolvedValueOnce({ id: 'r1', status: 'completed' });
      // Simulate the database after a racing completion: only the validated
      // old-status predicate makes the stale retry match zero rows.
      prisma.maintenance_requests.updateMany.mockImplementationOnce(
        ({ where }) => ({
          count: where.status === 'in_progress' ? 0 : 1,
        }),
      );

      await expect(
        service.update('u1', 'r1', { status: 'in_progress' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.maintenance_requests.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'r1',
            tenant_id: 'tenant-1',
            status: 'in_progress',
          },
        }),
      );
    });
  });
});

// ===================================================================
// Feature 59 D3 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor; drives the real MaintenanceRequestsService.
// ===================================================================

it('BP-BLUEPRINT-0752-001 BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const REQUEST = '60000000-0000-4000-8000-000000000001';
  const INSPECTOR = '40000000-0000-4000-8000-000000000001';
  const PERFORMER = '40000000-0000-4000-8000-000000000002';
  const tx = {
    maintenance_completions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'completion-1', ...data }),
      ),
    },
    maintenance_requests: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'in_progress',
        work_order_version: 3,
        organization_id: SCHOOL,
        asset_id: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
  };
  const db = {
    // The performed instant is labelled in the school's own timezone.
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: 'Africa/Johannesburg' }),
    },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn().mockResolvedValue({ id: PERFORMER }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
    },
    maintenance_requests: {
      findFirst: jest.fn().mockResolvedValue({
        id: REQUEST,
        status: 'in_progress',
        organization_id: SCHOOL,
      }),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const service = new MaintenanceRequestsService(
    db as unknown as PrismaService,
  );
  const completion = (over: Partial<CompleteWorkOrderDto> = {}) =>
    Object.assign(new CompleteWorkOrderDto(), {
      intent_id: '50000000-0000-4000-8000-000000000001',
      workOrderVersion: 3,
      performerRef: PERFORMER,
      performedAt: '2026-11-10T08:30:00Z',
      cost: { amount: '125.50', currency: 'ZAR' },
      financeRef: 'FIN-2026-0042',
      inspectionRef: 'INSP-2026-0107',
      inspectionAccepted: true,
      nextDueRule: 'annual',
      ...over,
    });
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  const signalLines = () =>
    warn.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('ASSET_MODEL_SIGNAL'))
      .map((l) => JSON.parse(l) as Record<string, unknown>);

  try {
    // 1. No accepted inspection: refused before any write, and counted.
    await expect(
      service.complete(
        INSPECTOR,
        REQUEST,
        completion({ inspectionAccepted: false }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(signalLines()).toEqual([
      expect.objectContaining({
        signal: 'maintenance_acceptance_missing_total',
        operation: 'maintenance.work_order.complete',
        outcome: 'MAINTENANCE.ACCEPTANCE.MISSING',
        asset_hash: hashAssetRef(REQUEST),
      }),
    ]);
    expect(JSON.stringify(signalLines())).not.toContain(REQUEST);

    // 2. A PATCH cannot complete the work order either.
    await expect(
      service.update(INSPECTOR, REQUEST, { status: 'completed' as const }),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
    });
    expect(db.maintenance_requests.updateMany).not.toHaveBeenCalled();
    expect(db.maintenance_requests.update).not.toHaveBeenCalled();
    expect(signalLines()).toHaveLength(2);

    // 3. The performer cannot accept their own work.
    await expect(
      service.complete(
        PERFORMER,
        REQUEST,
        completion({ intent_id: '50000000-0000-4000-8000-000000000002' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.SEPARATION_OF_DUTIES' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();

    // 4. Evidence for an older work-order version is not current: refused,
    //    nothing recorded.
    await expect(
      service.complete(
        INSPECTOR,
        REQUEST,
        completion({
          intent_id: '50000000-0000-4000-8000-000000000003',
          workOrderVersion: 2,
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.WORK_ORDER.STALE' },
    });
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
    expect(tx.maintenance_requests.updateMany).not.toHaveBeenCalled();

    // 5. Current, independently accepted evidence: the completion row (with
    //    its acceptance) is written first, then the status moves by a
    //    compare-and-set on the same version, inside the caller's school.
    await expect(
      service.complete(
        INSPECTOR,
        REQUEST,
        completion({ intent_id: '50000000-0000-4000-8000-000000000004' }),
      ),
    ).resolves.toMatchObject({
      id: 'completion-1',
      accepted_by: INSPECTOR,
      performer_ref: PERFORMER,
      work_order_version: 3,
      cost_amount: '125.50',
      cost_currency: 'ZAR',
    });
    const finds = tx.maintenance_requests.findFirst.mock.calls;
    const findWhere = finds[finds.length - 1][0].where as Record<
      string,
      unknown
    >;
    expect(findWhere).toMatchObject({
      id: REQUEST,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    const cas = tx.maintenance_requests.updateMany.mock.calls[0][0] as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    expect(cas.where).toMatchObject({
      id: REQUEST,
      tenant_id: TENANT,
      status: 'in_progress',
      work_order_version: 3,
    });
    expect(cas.data).toMatchObject({ status: 'completed' });
    expect(
      tx.maintenance_completions.create.mock.invocationCallOrder[0],
    ).toBeLessThan(
      tx.maintenance_requests.updateMany.mock.invocationCallOrder[0],
    );
  } finally {
    warn.mockRestore();
  }
});
