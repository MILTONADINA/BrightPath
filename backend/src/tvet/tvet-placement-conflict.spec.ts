import { Logger, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetPlacementConflictController } from './tvet-placement-conflict.controller';
import { TvetPlacementConflictService } from './tvet-placement-conflict.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const TENANT = 'tenant-a';
const PLACEMENT = 'att-1';
const PROPOSER = 'proposer-1';
const APPROVER = 'approver-1';
const CONFLICTED = 'conflicted-1';
const LEARNER_PROFILE = 'learner-profile-1';
const APPROVE_INPUT = {
  intent_id: 'intent-placement-approve-02',
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
};
const CONFLICT_INTENT = 'intent-placement-conflict-02';
const DECLARE_INPUT = {
  intent_id: CONFLICT_INTENT,
  actor_id: CONFLICTED,
  reason: 'Supervises the learner at the site',
};
const REQUEST = {
  user: { tenant_id: TENANT, sub: PROPOSER },
  authorizedRoleRows: [],
} as unknown as Request;

type ConflictPrisma = {
  placement_approvals: { findFirst: jest.Mock; create: jest.Mock };
  placement_conflict_declarations: {
    findFirst: jest.Mock;
    findMany: jest.Mock;
    create: jest.Mock;
  };
  industry_attachments: {
    findFirst: jest.Mock;
    updateMany: jest.Mock;
  };
  students: { findFirst: jest.Mock };
  student_program_enrollments: { findFirst: jest.Mock };
  placement_requirements: { findFirst: jest.Mock };
  tenants: { findUnique: jest.Mock };
  $queryRaw: jest.Mock;
  $executeRaw: jest.Mock;
  $transaction: jest.Mock;
};

describe('FR-003 placement approval authority: conflicted actors and declarations', () => {
  let attachments: TvetAttachmentsService;
  let controller: TvetPlacementConflictController;
  let audit: { logAwait: jest.Mock };
  let prisma: ConflictPrisma;

  const pendingRow = (overrides: Record<string, unknown> = {}) => ({
    id: PLACEMENT,
    status: 'pending',
    proposed_by: PROPOSER,
    placement_version: 1,
    enrollment_id: 'enr-1',
    site_partner_id: null,
    requirement_version: null,
    student_id: 'stu-1',
    ...overrides,
  });

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      placement_approvals: { findFirst: jest.fn(), create: jest.fn() },
      placement_conflict_declarations: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      industry_attachments: { findFirst: jest.fn(), updateMany: jest.fn() },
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
      controllers: [TvetPlacementConflictController],
      providers: [
        TvetAttachmentsService,
        TvetPlacementConflictService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    attachments = module.get(TvetAttachmentsService);
    controller = module.get(TvetPlacementConflictController);
    prisma.placement_approvals.findFirst.mockResolvedValue(null);
  });

  it('FR-003 refuses an approver declared conflicted with PLACEMENT.ACTOR.CONFLICTED and writes nothing', async () => {
    prisma.placement_conflict_declarations.findMany.mockResolvedValue([
      { declared_actor_id: CONFLICTED },
    ]);
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());

    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        CONFLICTED,
        APPROVE_INPUT,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-003 refuses the learner account as approver with PLACEMENT.ACTOR.CONFLICTED', async () => {
    prisma.students.findFirst.mockResolvedValue({
      profile_id: LEARNER_PROFILE,
    });
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());

    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        LEARNER_PROFILE,
        APPROVE_INPUT,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: TENANT },
      select: { profile_id: true },
    });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
  });

  it('FR-003 fails closed when the placement has no recorded proposer', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(
      pendingRow({ proposed_by: null }),
    );

    await expect(
      attachments.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
  });

  it('FR-003 looks conflicts up inside the tenant and placement predicates', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());
    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 1 });
    prisma.placement_approvals.create.mockResolvedValue({ id: 'dec-1' });

    await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(
      prisma.placement_conflict_declarations.findMany,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, placement_id: PLACEMENT },
      select: { declared_actor_id: true },
      take: 101,
    });
  });

  it('FR-003 fails closed when the declaration list is too long to evaluate in full', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());
    prisma.placement_conflict_declarations.findMany.mockResolvedValue(
      Array.from({ length: 101 }, (_, i) => ({ declared_actor_id: `a-${i}` })),
    );

    await expect(
      attachments.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-003 lets a non-conflicted approver approve while another actor is declared', async () => {
    prisma.placement_conflict_declarations.findMany.mockResolvedValue([
      { declared_actor_id: CONFLICTED },
    ]);
    prisma.industry_attachments.findFirst
      .mockResolvedValueOnce(pendingRow())
      .mockResolvedValueOnce({ id: PLACEMENT, status: 'approved' });
    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 1 });
    prisma.placement_approvals.create.mockResolvedValue({ id: 'dec-1' });

    await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(prisma.industry_attachments.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.placement_approvals.create).toHaveBeenCalledTimes(1);
  });

  it('FR-003 logs a conflict refusal with the registered code and no actor or placement identifier', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    prisma.placement_conflict_declarations.findMany.mockResolvedValue([
      { declared_actor_id: CONFLICTED },
    ]);
    prisma.industry_attachments.findFirst.mockResolvedValue(pendingRow());

    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        CONFLICTED,
        APPROVE_INPUT,
      ),
    ).rejects.toBeDefined();

    expect(warn).toHaveBeenCalledWith(
      'placement authority denied operation=placement.approve code=PLACEMENT.ACTOR.CONFLICTED',
    );
    const logged = warn.mock.calls.map((call) => String(call[0])).join(' ');
    expect(logged).not.toContain(CONFLICTED);
    expect(logged).not.toContain(PLACEMENT);
    warn.mockRestore();
  });

  it('FR-003 declaration route records the conflict in one transaction with its audit row', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue({
      students: { organization_id: 'org-1' },
    });
    prisma.placement_conflict_declarations.create.mockResolvedValue({
      id: 'decl-1',
    });

    const res = await controller.declareConflict(
      PLACEMENT,
      DECLARE_INPUT,
      REQUEST,
    );

    expect(res).toEqual({ id: 'decl-1' });
    expect(prisma.placement_conflict_declarations.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        organization_id: 'org-1',
        placement_id: PLACEMENT,
        declared_actor_id: CONFLICTED,
        declared_by: PROPOSER,
        intent_id: CONFLICT_INTENT,
        reason: DECLARE_INPUT.reason,
      },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: PROPOSER }),
      expect.objectContaining({ tx: prisma }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-003 replays the stored declaration for a retried intent without a second write', async () => {
    prisma.placement_conflict_declarations.findFirst.mockResolvedValueOnce({
      id: 'decl-1',
      intent_id: CONFLICT_INTENT,
    });

    const res = await controller.declareConflict(
      PLACEMENT,
      DECLARE_INPUT,
      REQUEST,
    );

    expect(res).toEqual({ id: 'decl-1', intent_id: CONFLICT_INTENT });
    expect(
      prisma.placement_conflict_declarations.create,
    ).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-003 returns the existing declaration when the same actor is declared again under a new intent', async () => {
    prisma.placement_conflict_declarations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'decl-1', declared_actor_id: CONFLICTED });
    prisma.industry_attachments.findFirst.mockResolvedValue({
      students: { organization_id: 'org-1' },
    });

    const res = await controller.declareConflict(
      PLACEMENT,
      { ...DECLARE_INPUT, intent_id: 'intent-placement-conflict-03' },
      REQUEST,
    );

    expect(res).toEqual({ id: 'decl-1', declared_actor_id: CONFLICTED });
    expect(
      prisma.placement_conflict_declarations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-003 refuses a declaration for a placement outside the caller scope with 404 and writes nothing', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(null);

    await expect(
      controller.declareConflict(PLACEMENT, DECLARE_INPUT, REQUEST),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.industry_attachments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: PLACEMENT, tenant_id: TENANT }),
      }),
    );
    expect(
      prisma.placement_conflict_declarations.create,
    ).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });
});
