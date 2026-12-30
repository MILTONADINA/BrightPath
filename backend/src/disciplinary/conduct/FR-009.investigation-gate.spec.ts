import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { UnprocessableEntityException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignInvestigatorDto } from '../dto/conduct-investigation.dto';
import { ConductInvestigationService } from './conduct-investigation.service';
import { intakeRequestDigest } from './conduct-intake.helper';

/**
 * FR-009 (BP-BLUEPRINT-0742-001): an investigator must hold a current
 * conflict-checked assignment and the code/policy version. The assignment is
 * refused before any write without a triaged allegation or an active conduct
 * policy version, and the bound policy version is stored on the assignment.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const CASE_ID = '33333333-3333-4333-8333-333333333333';
const INVESTIGATOR = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const NOW = new Date('2026-11-12T10:00:00.000Z');

const POLICY = {
  id: 'pv-1',
  organization_id: ORG,
  jurisdiction: 'KE',
  effective_from: new Date('2026-01-01T00:00:00.000Z'),
  effective_until: null,
  appeal_window_days: 10,
  proof_standard: 'balance_of_probabilities',
  aggregate_min_cell_size: null,
  allowed_outcome_types: [],
};

function investigationPrisma(
  opts: {
    allegation?: object | null;
    policy?: object | null;
    check?: object | null;
    replay?: object | null;
  } = {},
) {
  const prisma = {
    // CONDUCT-SCOPE: the caller manages discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: ORG }]),
    },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, student_id: 'st-1' }),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: INVESTIGATOR }) },
    conduct_allegations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.allegation === undefined ? { id: 'alg-1' } : opts.allegation,
        ),
    },
    conduct_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.policy === undefined ? POLICY : opts.policy),
    },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.check === undefined ? { conflict_declared: false } : opts.check,
        ),
    },
    conduct_investigations: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'inv-1',
        ...data,
      })),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

const ASSIGN_DTO = {
  intent_id: INTENT,
  investigator_user_id: INVESTIGATOR,
} as AssignInvestigatorDto;

function assignService(prisma: object) {
  return new ConductInvestigationService(prisma as unknown as PrismaService);
}

describe('FR-009 investigator assignment gate', () => {
  it('FR-009: no triage leads to refusal (CONDUCT.INVESTIGATION.TRIAGE_REQUIRED) with no write', async () => {
    const prisma = investigationPrisma({ allegation: null });
    const attempt = assignService(prisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.CONDUCT_INVESTIGATION_TRIAGE_REQUIRED,
      status: 422,
    });
    expect(prisma.conduct_allegations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          behavior_incident_id: CASE_ID,
        }),
      }),
    );
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-009: no active policy leads to refusal naming the policy (POLICY_MISSING)', async () => {
    const prisma = investigationPrisma({ policy: null });
    const attempt = assignService(prisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: {
        code: 'POLICY_MISSING',
        message: expect.stringContaining('activeConductPolicyVersion'),
      },
    });
    expect(prisma.conduct_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-009: a conflicted investigator is still refused after triage and policy pass', async () => {
    const prisma = investigationPrisma({ check: { conflict_declared: true } });
    await expect(
      assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW),
    ).rejects.toMatchObject({ response: { code: 'CONFLICT_DECLARED' } });
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-009: a valid case stores policy_version_id on the assignment', async () => {
    const prisma = investigationPrisma();
    const out = await assignService(prisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    expect(out).toEqual({ id: 'inv-1', replayed: false });
    expect(prisma.conduct_investigations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        policy_version_id: 'pv-1',
        assigned_at: NOW,
      }),
    });
  });

  it('FR-009: replay returns one assignment and runs no gate or write again', async () => {
    const digest = intakeRequestDigest({
      ...ASSIGN_DTO,
      incident_id: CASE_ID,
      actor_id: ACTOR,
    });
    const prisma = investigationPrisma({
      replay: { id: 'inv-1', request_digest: digest },
    });
    const out = await assignService(prisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    expect(out).toEqual({ id: 'inv-1', replayed: true });
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });
});
