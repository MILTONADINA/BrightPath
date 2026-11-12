import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  PLACEMENT_EVIDENCE_CLASSES,
  PlacementEvidenceClass,
} from './tvet-placement-evidence.helper';

const TENANT = 'tenant-a';
const PLACEMENT = 'att-ev-1';
const SITE = 'site-1';
const APPROVER = 'approver-1';
const PROPOSER = 'proposer-1';
const PROGRAM = 'prog-1';
const FUTURE_END = '2099-01-01T00:00:00.000Z';
const PAST_END = '2020-01-01T00:00:00.000Z';
const OWNER = '00000000-0000-4000-8000-0000000000aa';
const APPROVE_INPUT = {
  intent_id: 'intent-evidence-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
};

type Rec = {
  subject_kind: 'site' | 'plan';
  evidence_class: PlacementEvidenceClass;
  version: number;
  owner_user_id: string | null;
  owner_role: string | null;
  valid_from: Date;
  valid_until: Date;
};

const rec = (
  kind: 'site' | 'plan',
  cls: PlacementEvidenceClass,
  overrides: Partial<Rec> = {},
): Rec => ({
  subject_kind: kind,
  evidence_class: cls,
  version: 1,
  owner_user_id: OWNER,
  owner_role: null,
  valid_from: new Date('2020-01-01T00:00:00.000Z'),
  valid_until: new Date(FUTURE_END),
  ...overrides,
});

const allCurrent = (): Rec[] => [
  ...PLACEMENT_EVIDENCE_CLASSES.map((c) => rec('site', c)),
  ...PLACEMENT_EVIDENCE_CLASSES.map((c) => rec('plan', c)),
];

describe('FR-001/FR-002/FR-004 placement evidence gate on approval', () => {
  let service: TvetAttachmentsService;
  let prisma: {
    placement_approvals: { findFirst: jest.Mock; create: jest.Mock };
    placement_conflict_declarations: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    industry_attachments: { findFirst: jest.Mock; updateMany: jest.Mock };
    student_program_enrollments: { findFirst: jest.Mock };
    placement_requirements: { findFirst: jest.Mock };
    placement_evidence_records: { findMany: jest.Mock };
    tenants: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let audit: { logAwait: jest.Mock };

  const row = (overrides: Record<string, unknown> = {}) => ({
    id: PLACEMENT,
    status: 'pending',
    proposed_by: PROPOSER,
    placement_version: 1,
    enrollment_id: 'enr-1',
    site_partner_id: SITE,
    requirement_version: 1,
    ...overrides,
  });

  const requiredProgram = (placementRequired = true) => {
    prisma.student_program_enrollments.findFirst.mockResolvedValue({
      id: 'enr-1',
      program_id: PROGRAM,
    });
    prisma.placement_requirements.findFirst.mockResolvedValue(
      placementRequired ? { placement_required: true } : null,
    );
  };

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      placement_approvals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'dec-1' }),
      },
      // FR-003: the approval authority reads declared conflicts and the learner account.
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      student_program_enrollments: { findFirst: jest.fn() },
      placement_requirements: { findFirst: jest.fn() },
      placement_evidence_records: {
        findMany: jest.fn().mockResolvedValue(allCurrent()),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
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

  it('FR-001 creates no evidence gate when no published requirement record applies', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(
      row({ requirement_version: null, site_partner_id: null }),
    );
    prisma.placement_evidence_records.findMany.mockResolvedValue([]);

    const res = await service.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      APPROVE_INPUT,
    );

    expect(res.approval).toEqual({ id: 'dec-1' });
    expect(prisma.placement_evidence_records.findMany).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).toHaveBeenCalledTimes(1);
    expect(
      prisma.placement_approvals.create.mock.calls[0][0].data.evidence_versions,
    ).toEqual({});
  });

  it('FR-001 refuses with PLACEMENT.EVIDENCE.MISSING listing every missing class of site and plan with its owner', async () => {
    requiredProgram();
    prisma.placement_evidence_records.findMany.mockResolvedValue(
      allCurrent().filter(
        (r) => r.evidence_class !== 'insurance' || r.subject_kind !== 'site',
      ),
    );

    const err = await service
      .approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT)
      .catch(
        (e: unknown) =>
          e as { code?: string; response?: { details?: { gaps: unknown[] } } },
      );

    expect(err).toMatchObject({ code: 'PLACEMENT.EVIDENCE.MISSING' });
    const gaps = (err as { response: { details: { gaps: unknown[] } } })
      .response.details.gaps;
    expect(gaps).toEqual([
      expect.objectContaining({
        subject_kind: 'site',
        evidence_class: 'insurance',
        reason: 'missing',
        owner_user_id: null,
      }),
    ]);
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it.each(PLACEMENT_EVIDENCE_CLASSES)(
    'FR-001 omitting only the plan class %s blocks approval on its own',
    async (cls) => {
      requiredProgram();
      prisma.placement_evidence_records.findMany.mockResolvedValue(
        allCurrent().filter(
          (r) => !(r.subject_kind === 'plan' && r.evidence_class === cls),
        ),
      );

      await expect(
        service.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
      ).rejects.toMatchObject({ code: 'PLACEMENT.EVIDENCE.MISSING' });
      expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    },
  );

  it('FR-001 blocks every site-dependent class when no site is linked to the placement', async () => {
    requiredProgram();
    prisma.industry_attachments.findFirst.mockResolvedValue(
      row({ site_partner_id: null }),
    );

    const err = (await service
      .approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT)
      .catch((e: unknown) => e)) as {
      response: { details: { gaps: { reason: string }[] } };
    };

    const siteGaps = err.response.details.gaps.filter(
      (g: { reason: string }) => g.reason === 'no_site_linked',
    );
    expect(siteGaps).toHaveLength(PLACEMENT_EVIDENCE_CLASSES.length);
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-002 treats expired evidence as absent and names its owner', async () => {
    requiredProgram();
    prisma.placement_evidence_records.findMany.mockResolvedValue(
      allCurrent().map((r) =>
        r.subject_kind === 'site' && r.evidence_class === 'insurance'
          ? rec('site', 'insurance', {
              owner_user_id: null,
              owner_role: 'site_insurance_officer',
              valid_from: new Date('2019-01-01T00:00:00.000Z'),
              valid_until: new Date(PAST_END),
            })
          : r,
      ),
    );

    const err = (await service
      .approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT)
      .catch((e: unknown) => e)) as {
      code: string;
      response: { details: { gaps: unknown[] } };
    };

    expect(err.code).toBe('PLACEMENT.EVIDENCE.MISSING');
    expect(err.response.details.gaps).toEqual([
      {
        subject_kind: 'site',
        evidence_class: 'insurance',
        reason: 'expired',
        owner_user_id: null,
        owner_role: 'site_insurance_officer',
      },
    ]);
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-002 uses the highest version only: an expired newer record blocks even when an older one is valid', async () => {
    requiredProgram();
    prisma.placement_evidence_records.findMany.mockResolvedValue([
      rec('plan', 'safeguarding', {
        version: 2,
        valid_from: new Date('2019-01-01T00:00:00.000Z'),
        valid_until: new Date(PAST_END),
      }),
      rec('plan', 'safeguarding', { version: 1 }),
      ...allCurrent().filter(
        (r) =>
          !(r.subject_kind === 'plan' && r.evidence_class === 'safeguarding'),
      ),
    ]);

    const err = (await service
      .approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT)
      .catch((e: unknown) => e)) as {
      code: string;
      response: { details: { gaps: unknown[] } };
    };

    expect(err.code).toBe('PLACEMENT.EVIDENCE.MISSING');
    expect(err.response.details.gaps).toEqual([
      expect.objectContaining({
        subject_kind: 'plan',
        evidence_class: 'safeguarding',
        reason: 'expired',
      }),
    ]);
  });

  it('FR-002 treats evidence whose validity has not started as absent', async () => {
    requiredProgram();
    prisma.placement_evidence_records.findMany.mockResolvedValue(
      allCurrent().map((r) =>
        r.subject_kind === 'plan' && r.evidence_class === 'accessibility'
          ? rec('plan', 'accessibility', {
              valid_from: new Date('2099-06-01T00:00:00.000Z'),
            })
          : r,
      ),
    );

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.EVIDENCE.MISSING' });
  });

  it('FR-004 approves when the reviewed evidence snapshot matches and stores those exact versions', async () => {
    requiredProgram();
    const reviewed = Object.fromEntries([
      ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`site.${c}`, 1]),
      ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`plan.${c}`, 1]),
    ]);

    await service.approveAttachment(PLACEMENT, TENANT, APPROVER, {
      ...APPROVE_INPUT,
      evidence_versions: reviewed,
    });

    expect(
      prisma.placement_approvals.create.mock.calls[0][0].data.evidence_versions,
    ).toEqual(reviewed);
  });

  it('FR-004 refuses with PLACEMENT.EVIDENCE.STALE when evidence changed after review and changes nothing', async () => {
    requiredProgram();
    const reviewed = Object.fromEntries([
      ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`site.${c}`, 1]),
      ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`plan.${c}`, 1]),
    ]);
    prisma.placement_evidence_records.findMany.mockResolvedValue([
      ...allCurrent().filter(
        (r) => !(r.subject_kind === 'site' && r.evidence_class === 'insurance'),
      ),
      rec('site', 'insurance', { version: 2 }),
    ]);

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, APPROVER, {
        ...APPROVE_INPUT,
        evidence_versions: reviewed,
      }),
    ).rejects.toMatchObject({ code: 'PLACEMENT.EVIDENCE.STALE' });

    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_approvals.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-004 records an evidence refusal through the denial logger with no identifiers', async () => {
    requiredProgram();
    prisma.placement_evidence_records.findMany.mockResolvedValue([]);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    await expect(
      service.approveAttachment(PLACEMENT, TENANT, APPROVER, APPROVE_INPUT),
    ).rejects.toMatchObject({ code: 'PLACEMENT.EVIDENCE.MISSING' });

    const line = String(warn.mock.calls[0][0]);
    expect(line).toContain('operation=placement.approve');
    expect(line).toContain('code=PLACEMENT.EVIDENCE.MISSING');
    expect(line).not.toContain(PLACEMENT);
    expect(line).not.toContain(APPROVER);
    warn.mockRestore();
  });
});
