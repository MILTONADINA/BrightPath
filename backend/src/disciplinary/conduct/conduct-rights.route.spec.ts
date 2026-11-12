import { Test } from '@nestjs/testing';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

// The fair-process binding and per-allegation gates are their own rows (FR-006,
// FR-011); this file drives the FR-017 rights gate on the real service path.
jest.mock('./conduct-hearing-receipt.gate', () => ({
  assertHearingReceiptsBind: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-allegation-finalize.gate', () => ({
  assertEveryAllegationDecided: jest.fn().mockResolvedValue(undefined),
}));

/**
 * FR-017 (BP-BLUEPRINT-0746-001) / US-60.7 — current competent rights and
 * safeguarding policy governs: local custom cannot bypass disability
 * accommodation, safe advocacy or safeguarding escalation, and restorative
 * participation is voluntary and non-retaliatory. Driven through
 * DisciplinaryHearingsService.recordHearingOutcome and createSanction.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const HEARING = 'hearing-1';
const INCIDENT = 'incident-1';
// FR-020: the service takes the server-derived actor (here the executor, a
// tenant-wide admin) and the named approval separately from the sanction body.
const ACTOR = { tenantId: TENANT, actorId: 'executor-1' };
const APPROVAL = { approvalReference: 'approval-7', approverId: 'approver-1' };

interface Receipt {
  receipt_kind: string;
  party_role: string | null;
}

function prismaWith(
  opts: {
    receipts?: Receipt[];
    policy?: object | null;
    escalated?: boolean;
    measure?: boolean;
  } = {},
) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: INCIDENT, student_id: 'student-1' }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'student-1', organization_id: ORG }),
    },
    conduct_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy === undefined
            ? { jurisdiction: 'KE', allowed_outcome_types: ['suspension'] }
            : opts.policy,
        ),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn().mockResolvedValue(opts.receipts ?? []),
    },
    conduct_allegations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.escalated ? { id: 'allegation-1' } : null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    conduct_protective_measures: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.measure ? { id: 'measure-1' } : null),
    },
    conduct_conflict_checks: {
      findFirst: jest.fn().mockResolvedValue({ conflict_declared: false }),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ id: 'approver-1' }),
    },
    conduct_appeals: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_appeal_decisions: { findMany: jest.fn().mockResolvedValue([]) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue({
        id: HEARING,
        hearing_date: new Date('2026-11-10'),
        incident_id: INCIDENT,
        is_final: true,
        decision: 'substantiated',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    disciplinary_sanctions: {
      create: jest.fn().mockResolvedValue({ id: 'sanction-1' }),
    },
  };
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

async function build(prisma: object): Promise<DisciplinaryHearingsService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      DisciplinaryHearingsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(DisciplinaryHearingsService);
}

function sanctionData(overrides: Record<string, string> = {}) {
  return {
    incident_id: INCIDENT,
    student_id: 'student-1',
    hearing_id: HEARING,
    sanction_type: 'suspension',
    start_date: '2026-11-12',
    ...overrides,
  };
}

const sanction = (
  service: DisciplinaryHearingsService,
  overrides: Record<string, string> = {},
) => service.createSanction(ACTOR, sanctionData(overrides), APPROVAL);

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}

const finalize = (
  service: DisciplinaryHearingsService,
  decision = 'substantiated',
) =>
  service.recordHearingOutcome(HEARING, ACTOR, {
    decision,
    notes: 'Reasons recorded.',
  });

describe('FR-017 local custom cannot bypass a protected right at finalization', () => {
  it('FR-017 a required accommodation under no competent policy is refused before the write', async () => {
    const prisma = prismaWith({
      policy: null,
      receipts: [
        { receipt_kind: 'accommodation_required', party_role: null },
        { receipt_kind: 'accommodation_provided', party_role: null },
      ],
    });
    const service = await build(prisma);

    expect(await codeOf(finalize(service))).toBe(
      ErrorCode.CONDUCT_LOCAL_CUSTOM_BYPASS,
    );
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('FR-017 a named advocate who is not recorded present is a skipped right', async () => {
    const prisma = prismaWith({
      receipts: [{ receipt_kind: 'absence_recorded', party_role: 'advocate' }],
    });
    const service = await build(prisma);

    expect(await codeOf(finalize(service))).toBe(
      ErrorCode.CONDUCT_LOCAL_CUSTOM_BYPASS,
    );
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('FR-017 an escalated safeguarding case with no safety response is refused', async () => {
    const prisma = prismaWith({ escalated: true, measure: false });
    const service = await build(prisma);

    expect(await codeOf(finalize(service))).toBe(
      ErrorCode.CONDUCT_LOCAL_CUSTOM_BYPASS,
    );
    const where = prisma.conduct_allegations.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      triage_status: 'emergency_escalation',
    });
  });

  it('FR-017 rights honoured under the current policy let the hearing finalize', async () => {
    const prisma = prismaWith({
      escalated: true,
      measure: true,
      receipts: [
        { receipt_kind: 'accommodation_required', party_role: null },
        { receipt_kind: 'accommodation_provided', party_role: null },
        { receipt_kind: 'participant_present', party_role: 'advocate' },
      ],
    });
    const service = await build(prisma);

    await finalize(service);

    expect(prisma.disciplinary_hearings.updateMany).toHaveBeenCalledTimes(1);
    const receiptWhere =
      prisma.conduct_hearing_receipts.findMany.mock.calls[0][0].where;
    expect(receiptWhere).toMatchObject({
      tenant_id: TENANT,
      hearing_id: HEARING,
    });
  });

  it('FR-017 a case with no protected right in play keeps the existing path', async () => {
    const prisma = prismaWith({ policy: null });
    const service = await build(prisma);

    await finalize(service);

    expect(prisma.disciplinary_hearings.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('US-60.7 restorative participation is voluntary and non-retaliatory', () => {
  it('US-60.7 a restorative process recommended as the sanction is refused as coerced', async () => {
    const prisma = prismaWith();
    const service = await build(prisma);

    const result = service.recordHearingOutcome(HEARING, ACTOR, {
      decision: 'substantiated',
      notes: 'Reasons recorded.',
      sanctionRecommended: 'restorative_conference',
    });

    expect(await codeOf(result)).toBe(ErrorCode.CONDUCT_RESTORATIVE_COERCED);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('US-60.7 a restorative sanction is refused before any write', async () => {
    const prisma = prismaWith({
      policy: {
        jurisdiction: 'KE',
        allowed_outcome_types: ['restorative_circle'],
      },
    });
    const service = await build(prisma);

    const result = sanction(service, { sanction_type: 'restorative_circle' });

    expect(await codeOf(result)).toBe(ErrorCode.CONDUCT_RESTORATIVE_COERCED);
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});

describe('FR-017 sanction creation honours protected rights', () => {
  it('FR-017 a sanction on an escalated case with no safety response is refused', async () => {
    const prisma = prismaWith({ escalated: true, measure: false });
    const service = await build(prisma);

    expect(await codeOf(sanction(service))).toBe(
      ErrorCode.CONDUCT_LOCAL_CUSTOM_BYPASS,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-017 a refusal carries the gate code only, never a learner identifier', async () => {
    const prisma = prismaWith({ escalated: true, measure: false });
    const service = await build(prisma);

    const error = await sanction(service).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DomainException);
    const body = JSON.stringify((error as DomainException).getResponse());
    expect(body).not.toContain('student-1');
    expect(body).not.toContain(INCIDENT);
    expect((error as DomainException).getStatus()).toBe(422);
  });
});
