import { Test } from '@nestjs/testing';
import {
  UnprocessableEntityException,
  NotFoundException,
} from '@nestjs/common';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * US-60.5 / FR-012 — a sanction applies only to a final, substantiated finding
 * that no appeal overturned, and a filed appeal without a decision stays the
 * sanction. Driven through DisciplinaryHearingsService.createSanction, the call
 * the sanctions route makes after the approver and approval gates.
 */
const TENANT = 'tenant-1';
const HEARING = 'hearing-1';
const ORG = 'org-1';

// FR-020: the service takes the server-derived actor (the executor, a
// tenant-wide admin here) and the named approval separately from the body.
const EXECUTOR = { tenantId: TENANT, actorId: 'executor-1' };
const APPROVAL = { approvalReference: 'approval-7', approverId: 'approver-1' };

function sanctionData(overrides: Record<string, string | undefined> = {}) {
  return {
    incident_id: 'incident-1',
    student_id: 'student-1',
    hearing_id: HEARING,
    sanction_type: 'suspension',
    start_date: '2026-11-12',
    ...overrides,
  };
}

const createSanction = (
  service: DisciplinaryHearingsService,
  overrides: Record<string, string | undefined> = {},
) => service.createSanction(EXECUTOR, sanctionData(overrides), APPROVAL);

function prismaWith(opts: {
  hearing?: object | null;
  appeals?: { id: string }[];
  decisions?: { outcome: string }[];
  approver?: object | null;
  /** Latest executor conflict check; null means no check recorded. */
  conflictCheck?: object | null;
  /** A decision of this hearing decided by the executor; null when none. */
  decision?: object | null;
  /** Policy in force for the school; null means none is configured. */
  policy?: object | null;
}) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
    // FR-017: no receipts, no safeguarding escalation on this case.
    conduct_hearing_receipts: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_allegations: { findFirst: jest.fn().mockResolvedValue(null) },
    conduct_protective_measures: { findFirst: jest.fn() },
    // FR-007 / FR-015: the policy in force names the permitted sanction types.
    conduct_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy === undefined
            ? { allowed_outcome_types: ['suspension'] }
            : opts.policy,
        ),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.conflictCheck === undefined
            ? { conflict_declared: false }
            : opts.conflictCheck,
        ),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(opts.decision ?? null),
    },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'incident-1', student_id: 'student-1' }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'student-1', organization_id: ORG }),
    },
    profiles: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.approver === undefined ? { id: 'approver-1' } : opts.approver,
        ),
    },
    disciplinary_hearings: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.hearing === undefined
            ? { id: HEARING, is_final: true, decision: 'substantiated' }
            : opts.hearing,
        ),
    },
    conduct_appeals: {
      findMany: jest.fn().mockResolvedValue(opts.appeals ?? []),
    },
    conduct_appeal_decisions: {
      findMany: jest.fn().mockResolvedValue(opts.decisions ?? []),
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

describe('US-60.5 / FR-012 sanction applies only to a valid, unstayed finding', () => {
  it('US-60.5 a sanction on a finding that is not yet final is refused with no write', async () => {
    const prisma = prismaWith({
      hearing: { id: HEARING, is_final: false, decision: 'substantiated' },
    });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('US-60.5 a dismissed finding cannot carry a sanction', async () => {
    const prisma = prismaWith({
      hearing: { id: HEARING, is_final: true, decision: 'dismissed' },
    });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an appeal that overturned the finding forbids the sanction', async () => {
    const prisma = prismaWith({
      appeals: [{ id: 'appeal-1' }],
      decisions: [{ outcome: 'overturned' }],
    });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an undecided appeal stays the sanction until it is decided', async () => {
    const prisma = prismaWith({ appeals: [{ id: 'appeal-1' }], decisions: [] });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an upheld appeal leaves the substantiated finding able to carry the sanction', async () => {
    const prisma = prismaWith({
      appeals: [{ id: 'appeal-1' }],
      decisions: [{ outcome: 'upheld' }],
    });
    const service = await build(prisma);

    await createSanction(service);

    expect(prisma.disciplinary_sanctions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        approval_reference: 'approval-7',
        approved_by: 'approver-1',
        imposed_by: 'executor-1',
      }),
    });
  });

  it('US-60.5 a hearing outside the caller tenant is not found before any gate', async () => {
    const prisma = prismaWith({});
    prisma.disciplinary_hearings.findFirst.mockResolvedValueOnce(null);
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.conduct_appeals.findMany).not.toHaveBeenCalled();
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});

describe('US-60.5 / FR-007 fail closed: a sanction needs a finding', () => {
  it('US-60.5 sanction without hearing_id is refused before any lookup or write', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await expect(
      createSanction(service, { hearing_id: undefined }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.disciplinary_hearings.findFirst).not.toHaveBeenCalled();
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('US-60.5 sanction with a blank hearing_id is refused as no finding', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await expect(
      createSanction(service, { hearing_id: '  ' }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});

describe('US-60.5 / FR-012 approver must be a current, active user of the school', () => {
  it('US-60.5 an unknown, foreign or inactive approver is refused with no write', async () => {
    const prisma = prismaWith({ approver: null });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('US-60.5 the approver lookup is scoped to tenant, school and active status', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await createSanction(service);

    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'approver-1',
        tenant_id: TENANT,
        organization_id: ORG,
        status: 'active',
      },
      select: { id: true },
    });
  });

  it('US-60.5 the stored approver and approval reference are read back by the sanction read', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await createSanction(service);

    const stored = prisma.disciplinary_sanctions.create.mock.calls[0][0].data;
    expect(stored.approved_by).toBe('approver-1');
    expect(stored.approval_reference).toBe('approval-7');
  });
});

describe('FR-009 / FR-012 executor must hold a current conflict check', () => {
  it('FR-009 / FR-012 an executor with no conflict check is refused (CONFLICT_UNDECLARED) with no write', async () => {
    const prisma = prismaWith({ conflictCheck: null });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: { code: 'CONFLICT_UNDECLARED' },
    });
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-012 an executor who declared a conflict is refused (CONFLICT_DECLARED) with no write', async () => {
    const prisma = prismaWith({ conflictCheck: { conflict_declared: true } });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: { code: 'CONFLICT_DECLARED' },
    });
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-012 the executor check is read for this case, the imposing actor and the executor role', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await createSanction(service);

    expect(prisma.conduct_conflict_checks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          behavior_incident_id: 'incident-1',
          person_user_id: 'executor-1',
          role: 'executor',
        }),
      }),
    );
  });

  it('FR-012 the decision maker of a finding cannot execute its sanction (SEPARATION_VIOLATION) with no write', async () => {
    const prisma = prismaWith({ decision: { id: 'dec-1' } });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: { code: 'SEPARATION_VIOLATION' },
    });
    expect(
      prisma.conduct_hearing_allegation_decisions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          hearing_id: HEARING,
          decided_by: 'executor-1',
        }),
      }),
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});

describe('FR-007 / FR-015 / US-60.7 a sanction type must be permitted by the school conduct policy', () => {
  it('FR-007 a school with no conduct policy in force refuses the sanction (POLICY_MISSING) naming the missing element, with no write', async () => {
    const prisma = prismaWith({ policy: null });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: {
        code: 'POLICY_MISSING',
        message: 'Conduct policy does not decide: allowedOutcomeTypes',
      },
    });
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-007 a policy that names no permitted outcome types refuses the sanction (POLICY_MISSING)', async () => {
    const prisma = prismaWith({ policy: { allowed_outcome_types: [] } });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: { code: 'POLICY_MISSING' },
    });
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-007 a sanction type the policy does not list is refused (OUTCOME_NOT_PERMITTED), and a listed one is accepted', async () => {
    const prisma = prismaWith({
      policy: { allowed_outcome_types: ['detention'] },
    });
    const service = await build(prisma);

    await expect(createSanction(service)).rejects.toMatchObject({
      response: { code: 'OUTCOME_NOT_PERMITTED' },
    });
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();

    await createSanction(service, { sanction_type: 'detention' });
    expect(prisma.disciplinary_sanctions.create).toHaveBeenCalledTimes(1);
  });

  it('FR-007 the policy is read for the tenant and the student school, in force now', async () => {
    const prisma = prismaWith({});
    const service = await build(prisma);

    await createSanction(service);

    expect(prisma.conduct_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });
});
