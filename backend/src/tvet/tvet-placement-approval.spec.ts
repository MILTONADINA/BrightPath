import { Test, TestingModule } from '@nestjs/testing';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const TENANT = 'tenant-a';
const PLACEMENT = 'att-1';
const APPROVER = 'approver-1';
const PROPOSER = 'proposer-1';
const APPROVE_INPUT = {
  intent_id: 'intent-placement-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
};
// FR-004 / US-92.2: a replay is the same request only when approver, base
// version and reason equal the stored decision, so the stored row carries them.
const STORED_DECISION = {
  id: 'dec-1',
  intent_id: APPROVE_INPUT.intent_id,
  base_version: 1,
  actor_id: APPROVER,
  reason: APPROVE_INPUT.reason,
};

describe('FR-004 placement approval: replay, stale-base and conflict refusal', () => {
  let service: TvetAttachmentsService;
  let audit: { logAwait: jest.Mock };
  let prisma: {
    placement_approvals: { findFirst: jest.Mock; create: jest.Mock };
    placement_conflict_declarations: { findMany: jest.Mock };
    industry_attachments: {
      findFirst: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    students: { findFirst: jest.Mock };
    student_program_enrollments: { findFirst: jest.Mock };
    placement_requirements: { findFirst: jest.Mock };
    tenants: { findUnique: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  const pendingRow = (overrides: Record<string, unknown> = {}) => ({
    id: PLACEMENT,
    status: 'pending',
    proposed_by: PROPOSER,
    placement_version: 1,
    ...overrides,
  });

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      placement_approvals: { findFirst: jest.fn(), create: jest.fn() },
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      industry_attachments: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      placement_requirements: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetAttachmentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(TvetAttachmentsService);
  });

  it('FR-004 records the authenticated requester as the placement proposer on create', async () => {
    prisma.industry_attachments.create.mockResolvedValue({ id: PLACEMENT });

    await service.createAttachment({
      tenant_id: TENANT,
      student_id: 'stu-1',
      company_name: 'Acme Ltd',
      start_date: '2026-01-01',
      end_date: '2026-03-01',
      proposed_by: PROPOSER,
    });

    expect(
      prisma.industry_attachments.create.mock.calls[0][0].data.proposed_by,
    ).toBe(PROPOSER);
  });

  it('FR-004 replays the original decision for a retried intent without a second write', async () => {
    prisma.placement_approvals.findFirst.mockResolvedValue(STORED_DECISION);
    prisma.industry_attachments.findFirst.mockResolvedValue({
      id: PLACEMENT,
      status: 'approved',
    });

    const res = await service.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(res.approval).toEqual(STORED_DECISION);
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        placement_id: PLACEMENT,
        intent_id: APPROVE_INPUT.intent_id,
      },
    });
  });

  it('FR-004 refuses an approval from a stale base version with WORKFLOW.VERSION.STALE and changes nothing', async () => {
    prisma.placement_approvals.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst.mockResolvedValue(
      pendingRow({ placement_version: 2 }),
    );

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });

    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-004 refuses the proposer with PLACEMENT.ACTOR.CONFLICTED and changes nothing', async () => {
    prisma.placement_approvals.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, PROPOSER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
  });

  it('FR-004 commits the compare-and-set, the decision and its audit row in one transaction', async () => {
    prisma.placement_approvals.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst
      .mockResolvedValueOnce(pendingRow())
      .mockResolvedValueOnce({ id: PLACEMENT, status: 'approved' });
    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 1 });
    prisma.placement_approvals.create.mockResolvedValue(STORED_DECISION);

    const res = await service.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(res.approval).toEqual(STORED_DECISION);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const claim = prisma.industry_attachments.updateMany.mock.calls[0][0];
    expect(claim.where).toEqual({
      id: PLACEMENT,
      tenant_id: TENANT,
      status: 'pending',
      placement_version: 1,
    });
    expect(claim.data.placement_version).toEqual({ increment: 1 });
    expect(prisma.placement_approvals.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        placement_id: PLACEMENT,
        intent_id: APPROVE_INPUT.intent_id,
        base_version: 1,
        actor_id: APPROVER,
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: APPROVER }),
      expect.objectContaining({ tx: prisma }),
    );
  });

  it('FR-004 gives the losing concurrent approver WORKFLOW.VERSION.STALE and records no second decision', async () => {
    prisma.placement_approvals.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());
    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });

    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-004 returns the committed decision when a same-intent retry lost the race', async () => {
    prisma.placement_approvals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(STORED_DECISION);
    prisma.industry_attachments.findFirst
      .mockResolvedValueOnce(pendingRow())
      .mockResolvedValueOnce({ id: PLACEMENT, status: 'approved' });
    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 0 });

    const res = await service.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(res.approval).toEqual(STORED_DECISION);
  });
});
