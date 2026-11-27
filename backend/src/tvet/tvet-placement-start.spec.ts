import { validate } from 'class-validator';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PublishPlanObligationsDto } from './dto/placement-plan.dto';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetPlacementEvidenceService } from './tvet-placement-evidence.service';
import {
  PLACEMENT_EVIDENCE_CLASSES,
  PlacementEvidenceClass,
} from './tvet-placement-evidence.helper';

const TENANT = 'tenant-a';
const PLACEMENT = 'att-start-1';
const SITE = 'site-1';
const ACTOR = 'coordinator-1';
const START_INPUT = { intent_id: 'intent-placement-start-01' };
const OBLIGATIONS_ROW = {
  id: 'ob-1',
  version: 1,
  duration_days: 42,
  attendance_min_percent: 85,
  log_frequency_days: 7,
  min_evidence_items: 3,
  evidence_obligations: ['supervisor sign-off each fortnight'],
};
const OWNER = '44444444-4444-4444-8444-444444444444';

const currentRecords = (overrides: Record<string, unknown> = {}) =>
  [
    ...PLACEMENT_EVIDENCE_CLASSES.map((c: PlacementEvidenceClass) => ({
      subject_kind: 'site',
      evidence_class: c,
      version: 1,
      owner_user_id: OWNER,
      owner_role: null,
      valid_from: new Date('2020-01-01T00:00:00.000Z'),
      valid_until: new Date('2099-01-01T00:00:00.000Z'),
    })),
    ...PLACEMENT_EVIDENCE_CLASSES.map((c: PlacementEvidenceClass) => ({
      subject_kind: 'plan',
      evidence_class: c,
      version: 1,
      owner_user_id: OWNER,
      owner_role: null,
      valid_from: new Date('2020-01-01T00:00:00.000Z'),
      valid_until: new Date('2099-01-01T00:00:00.000Z'),
    })),
  ].map((r) => ({ ...r, ...overrides }));

describe('FR-005/FR-006 placement start and plan obligations', () => {
  let attachments: TvetAttachmentsService;
  let evidence: TvetPlacementEvidenceService;
  let audit: { logAwait: jest.Mock };
  let prisma: {
    placement_starts: { findFirst: jest.Mock; create: jest.Mock };
    placement_approvals: { findFirst: jest.Mock };
    placement_plan_obligations: { findFirst: jest.Mock; create: jest.Mock };
    industry_attachments: {
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
    student_program_enrollments: { findFirst: jest.Mock };
    placement_requirements: { findFirst: jest.Mock };
    placement_evidence_records: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  const approvedRow = (overrides: Record<string, unknown> = {}) => ({
    id: PLACEMENT,
    status: 'approved',
    placement_version: 2,
    enrollment_id: 'enr-1',
    site_partner_id: SITE,
    requirement_version: 1,
    ...overrides,
  });

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      placement_starts: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'start-1' }),
      },
      placement_approvals: {
        findFirst: jest.fn().mockResolvedValue({ id: 'appr-1' }),
      },
      placement_plan_obligations: {
        findFirst: jest.fn().mockResolvedValue(OBLIGATIONS_ROW),
        create: jest.fn(),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(approvedRow()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      student_program_enrollments: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'enr-1', program_id: 'prog-1' }),
      },
      placement_requirements: {
        findFirst: jest.fn().mockResolvedValue({ placement_required: true }),
      },
      placement_evidence_records: {
        findMany: jest.fn().mockResolvedValue(currentRecords()),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetAttachmentsService,
        TvetPlacementEvidenceService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    attachments = module.get(TvetAttachmentsService);
    evidence = module.get(TvetPlacementEvidenceService);
  });

  it('FR-005 refuses a start after the site approval was revoked (expired evidence), marks the placement under review and has no start effect', async () => {
    prisma.placement_evidence_records.findMany.mockResolvedValue(
      currentRecords().map((r) =>
        r.subject_kind === 'site' && r.evidence_class === 'insurance'
          ? { ...r, valid_until: new Date('2021-01-01T00:00:00.000Z') }
          : r,
      ),
    );

    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, ACTOR, START_INPUT),
    ).rejects.toMatchObject({
      code: 'PLACEMENT.EVIDENCE.MISSING',
      response: {
        details: {
          gaps: [
            expect.objectContaining({
              subject_kind: 'site',
              evidence_class: 'insurance',
              reason: 'expired',
            }),
          ],
        },
      },
    });

    expect(prisma.industry_attachments.updateMany).toHaveBeenCalledWith({
      where: { id: PLACEMENT, tenant_id: TENANT },
      data: { under_review: true },
    });
    expect(prisma.placement_starts.create).not.toHaveBeenCalled();
    expect(
      prisma.industry_attachments.updateMany.mock.calls.some(
        (c) => c[0].data.status === 'ongoing',
      ),
    ).toBe(false);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ transition: 'start_refused' }),
      }),
    );
  });

  it('FR-006 refuses a start with no published plan obligations (no default duration) and starts nothing', async () => {
    prisma.placement_plan_obligations.findFirst.mockResolvedValue(null);

    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, ACTOR, START_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.PLAN.UNCONFIGURED' });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_starts.create).not.toHaveBeenCalled();
  });

  it('FR-005 a valid start flips status under a placement_version CAS and records the immutable obligations it used', async () => {
    const res = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      ACTOR,
      START_INPUT,
    );

    expect(res).toEqual({ id: 'start-1' });
    const claim = prisma.industry_attachments.updateMany.mock.calls[0][0];
    expect(claim.where).toEqual(
      expect.objectContaining({
        id: PLACEMENT,
        tenant_id: TENANT,
        status: 'approved',
        placement_version: 2,
      }),
    );
    expect(claim.data).toEqual(
      expect.objectContaining({ status: 'ongoing', under_review: false }),
    );
    expect(prisma.placement_starts.create.mock.calls[0][0].data).toEqual({
      tenant_id: TENANT,
      placement_id: PLACEMENT,
      intent_id: START_INPUT.intent_id,
      approval_id: 'appr-1',
      obligations_id: 'ob-1',
      obligations_version: 1,
      duration_days: 42,
      attendance_min_percent: 85,
      log_frequency_days: 7,
      min_evidence_items: 3,
      evidence_obligations: OBLIGATIONS_ROW.evidence_obligations,
      started_by: ACTOR,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: ACTOR }),
      expect.objectContaining({ tx: prisma }),
    );
  });

  it('FR-005 a retried start intent returns the stored start with no second write', async () => {
    prisma.placement_starts.findFirst.mockResolvedValue({ id: 'start-1' });

    const res = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      ACTOR,
      START_INPUT,
    );

    expect(res).toEqual({ id: 'start-1' });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_starts.create).not.toHaveBeenCalled();
  });

  it('FR-005 refuses to start a placement that is not approved, with no authority check and no write', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(
      approvedRow({ status: 'pending' }),
    );

    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, ACTOR, START_INPUT),
    ).rejects.toThrow('Attachment must be approved first');
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-006 keeps a placement that has no published requirement startable on its plan obligations alone', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(
      approvedRow({ requirement_version: null, site_partner_id: null }),
    );

    await attachments.startAttachment(PLACEMENT, TENANT, ACTOR, START_INPUT);

    expect(prisma.placement_evidence_records.findMany).not.toHaveBeenCalled();
    expect(prisma.placement_starts.create).toHaveBeenCalledTimes(1);
  });

  it('FR-006 the plan obligations DTO has no defaults: an empty body fails validation on every field', async () => {
    const dto = Object.assign(new PublishPlanObligationsDto(), {});
    const errors = await validate(dto);
    const fields = errors.map((e) => e.property).sort();
    expect(fields).toEqual(
      [
        'attendance_min_percent',
        'duration_days',
        'evidence_obligations',
        'intent_id',
        'log_frequency_days',
        'min_evidence_items',
        'version',
      ].sort(),
    );
  });

  describe('publishing the plan obligations', () => {
    const PUBLISH = {
      intent_id: 'intent-plan-obligations-01',
      version: 1,
      duration_days: 42,
      attendance_min_percent: 85,
      log_frequency_days: 7,
      min_evidence_items: 3,
      evidence_obligations: [],
    };

    beforeEach(() => {
      prisma.placement_plan_obligations.findFirst.mockResolvedValue(null);
      prisma.placement_plan_obligations.create.mockResolvedValue({
        id: 'ob-1',
      });
      prisma.industry_attachments.findFirst.mockResolvedValue({
        id: PLACEMENT,
        status: 'pending',
      });
    });

    it('FR-006 publishes version 1 for a pending placement with an audit row in the same transaction', async () => {
      await evidence.publishPlanObligations(PLACEMENT, TENANT, ACTOR, PUBLISH);

      expect(prisma.placement_plan_obligations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          placement_id: PLACEMENT,
          version: 1,
          duration_days: 42,
          published_by: ACTOR,
        }),
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: TENANT }),
        expect.objectContaining({ tx: prisma }),
      );
    });

    it('FR-006 replays the stored version for a retried intent', async () => {
      prisma.placement_plan_obligations.findFirst.mockResolvedValueOnce({
        id: 'ob-1',
      });

      const res = await evidence.publishPlanObligations(
        PLACEMENT,
        TENANT,
        ACTOR,
        PUBLISH,
      );

      expect(res).toEqual({ id: 'ob-1' });
      expect(prisma.placement_plan_obligations.create).not.toHaveBeenCalled();
    });

    it('FR-006 refuses a version that does not follow the current one', async () => {
      prisma.placement_plan_obligations.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ version: 3 });

      await expect(
        evidence.publishPlanObligations(PLACEMENT, TENANT, ACTOR, PUBLISH),
      ).rejects.toMatchObject({
        code: 'WORKFLOW.VERSION.STALE',
        response: { details: { currentVersion: 3 } },
      });
      expect(prisma.placement_plan_obligations.create).not.toHaveBeenCalled();
    });

    it('FR-006 refuses to change obligations once the placement is approved', async () => {
      prisma.industry_attachments.findFirst.mockResolvedValue({
        id: PLACEMENT,
        status: 'approved',
      });

      await expect(
        evidence.publishPlanObligations(PLACEMENT, TENANT, ACTOR, PUBLISH),
      ).rejects.toThrow(
        'Plan obligations can only change while the placement is pending',
      );
      expect(prisma.placement_plan_obligations.create).not.toHaveBeenCalled();
    });
  });
});
