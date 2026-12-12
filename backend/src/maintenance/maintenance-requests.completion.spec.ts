import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CompleteWorkOrderDto,
  CompletionCostDto,
} from './dto/maintenance-completion.dto';
import { completionDigest } from './maintenance-completion-digest.helper';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): a work order completes only from an inspected
 * completion. These cases drive MaintenanceRequestsService.complete and update
 * with mocked Prisma (the tx client carries the completion and status writes).
 */
describe('FR-006 BP-BLUEPRINT-0752-001: maintenance completion needs an inspected acceptance', () => {
  let service: MaintenanceRequestsService;

  const TENANT = 'tenant-1';
  const REQUEST = 'req-1';
  const INSPECTOR = 'inspector-1';
  const PERFORMER = 'performer-1';
  const INTENT = 'intent-maint-complete-01';

  const tx = {
    maintenance_completions: { findFirst: jest.fn(), create: jest.fn() },
    maintenance_requests: { findFirst: jest.fn(), updateMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn().mockResolvedValue({ id: PERFORMER }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    maintenance_requests: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };

  const cost: CompletionCostDto = { amount: '125.50', currency: 'ZAR' };
  const base = (
    over: Partial<CompleteWorkOrderDto> = {},
  ): CompleteWorkOrderDto =>
    Object.assign(new CompleteWorkOrderDto(), {
      intent_id: INTENT,
      workOrderVersion: 3,
      performerRef: PERFORMER,
      performedAt: '2026-11-10T08:30:00Z',
      cost,
      financeRef: 'FIN-2026-0042',
      inspectionRef: 'INSP-2026-0107',
      inspectionAccepted: true,
      nextDueRule: 'annual',
      ...over,
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaintenanceRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaintenanceRequestsService);
    tx.maintenance_requests.findFirst.mockResolvedValue({
      status: 'in_progress',
      work_order_version: 3,
      organization_id: 'school-1',
      asset_id: null,
    });
    tx.maintenance_completions.findFirst.mockResolvedValue(null);
    tx.maintenance_completions.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: 'completion-1', ...data }),
    );
    tx.maintenance_requests.updateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => jest.clearAllMocks());

  it('refuses a PATCH that sets a work order to completed and writes nothing', async () => {
    await expect(
      service.update(INSPECTOR, REQUEST, { status: 'completed' }),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
    });
    expect(prisma.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a completion with no accepted inspection (vendor timeout) and creates no completed state', async () => {
    const err = await service
      .complete(INSPECTOR, REQUEST, base({ inspectionAccepted: false }))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
    expect(tx.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('refuses the performer accepting their own work (separation of duties)', async () => {
    await expect(
      service.complete(PERFORMER, REQUEST, base({ performerRef: PERFORMER })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
  });

  it('refuses a performer who is not in the caller tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.complete(INSPECTOR, REQUEST, base()),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a completion made against a stale work-order version (409) and writes nothing', async () => {
    tx.maintenance_requests.findFirst.mockResolvedValueOnce({
      status: 'in_progress',
      work_order_version: 4,
      organization_id: 'school-1',
      asset_id: null,
    });
    await expect(
      service.complete(INSPECTOR, REQUEST, base()),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.WORK_ORDER.STALE' },
    });
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
    expect(tx.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('records the bound completion and moves the work order to completed in one transaction', async () => {
    const result = await service.complete(INSPECTOR, REQUEST, base());
    expect(result).toMatchObject({ id: 'completion-1' });
    expect(tx.maintenance_completions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        maintenance_request_id: REQUEST,
        intent_id: INTENT,
        work_order_version: 3,
        performer_ref: PERFORMER,
        cost_amount: '125.50',
        cost_currency: 'ZAR',
        finance_ref: 'FIN-2026-0042',
        inspection_ref: 'INSP-2026-0107',
        next_due_rule: 'annual',
        accepted_by: INSPECTOR,
        created_by: INSPECTOR,
      }),
    });
    expect(tx.maintenance_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: REQUEST,
        tenant_id: TENANT,
        // ADR-006: the compare-and-set is pinned to the work order's own school leaf.
        organization_id: 'school-1',
        status: 'in_progress',
        work_order_version: 3,
      },
      data: expect.objectContaining({ status: 'completed' }),
    });
    // The completion row is written before the status moves (the database
    // trigger then sees the acceptance for the current version).
    const createOrder =
      tx.maintenance_completions.create.mock.invocationCallOrder[0];
    const statusOrder =
      tx.maintenance_requests.updateMany.mock.invocationCallOrder[0];
    expect(createOrder).toBeLessThan(statusOrder);
  });

  it('a lost compare-and-set on the status moves nothing to completed', async () => {
    tx.maintenance_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.complete(INSPECTOR, REQUEST, base()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('replays the same intent and returns the original completion without a second write', async () => {
    const dto = base();
    tx.maintenance_completions.findFirst.mockResolvedValueOnce({
      id: 'completion-1',
      intent_digest: completionDigest(REQUEST, dto),
    });
    const replay = await service.complete(INSPECTOR, REQUEST, dto);
    expect(replay).toMatchObject({ id: 'completion-1' });
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
    expect(tx.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a changed completion payload (409)', async () => {
    tx.maintenance_completions.findFirst.mockResolvedValueOnce({
      id: 'completion-1',
      intent_digest: completionDigest(REQUEST, base()),
    });
    await expect(
      service.complete(
        INSPECTOR,
        REQUEST,
        base({ cost: { amount: '999.00', currency: 'ZAR' } }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.maintenance_completions.create).not.toHaveBeenCalled();
  });

  it('bumps the work-order version on an ordinary PATCH so older completions go stale', async () => {
    prisma.maintenance_requests.findFirst.mockResolvedValue({
      id: REQUEST,
      status: 'in_progress',
    });
    await service.update(INSPECTOR, REQUEST, { notes: 'parts ordered' });
    expect(prisma.maintenance_requests.updateMany).toHaveBeenCalledWith({
      where: expect.any(Object),
      data: expect.objectContaining({
        work_order_version: { increment: 1 },
      }),
    });
  });
});
