import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignInvestigatorDto } from '../dto/conduct-investigation.dto';
import { ConductInvestigationService } from './conduct-investigation.service';

/**
 * US-60.1: intake records an allegation, not a finding, and triage precedes
 * investigation. Emergency or protective action never changes the allegation's
 * learner_status and never removes evidence.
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
      findFirst: jest.fn().mockResolvedValue({ id: CASE_ID, student_id: 'st-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }) },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: INVESTIGATOR }) },
    conduct_allegations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.allegation === undefined ? { id: 'alg-1' } : opts.allegation),
    },
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(opts.policy === undefined ? POLICY : opts.policy),
    },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.check === undefined ? { conflict_declared: false } : opts.check),
    },
    conduct_investigations: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest.fn(async ({ data }: { data: object }) => ({ id: 'inv-1', ...data })),
    },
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


describe('US-60.1 triage before investigation', () => {
  it('US-60.1: no triage leads to refusal - an untriaged case cannot get an investigator', async () => {
    const prisma = investigationPrisma({ allegation: null });
    await expect(
      assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.CONDUCT_INVESTIGATION_TRIAGE_REQUIRED });
    expect(prisma.conduct_policy_versions.findFirst).not.toHaveBeenCalled();
    expect(prisma.conduct_conflict_checks.findFirst).not.toHaveBeenCalled();
  });

  it('US-60.1: only a recorded triage outcome counts (screened or emergency escalation)', async () => {
    const prisma = investigationPrisma();
    await assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW);
    expect(prisma.conduct_allegations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          triage_status: { in: ['screened', 'emergency_escalation'] },
        }),
      }),
    );
  });

  it('US-60.1: no active policy leads to refusal naming the policy', async () => {
    const prisma = investigationPrisma({ policy: null });
    await expect(
      assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW),
    ).rejects.toMatchObject({ response: { code: 'POLICY_MISSING' } });
  });

  it('US-60.1: a conflicted investigator is still refused', async () => {
    const prisma = investigationPrisma({ check: null });
    await expect(
      assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW),
    ).rejects.toMatchObject({ response: { code: 'CONFLICT_UNDECLARED' } });
  });

  it('US-60.1: a valid case stores policy_version_id and replay returns one assignment', async () => {
    const prisma = investigationPrisma();
    const first = await assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW);
    const stored = prisma.conduct_investigations.create.mock.calls[0][0].data as {
      policy_version_id: string;
      request_digest: string;
    };
    expect(stored.policy_version_id).toBe('pv-1');
    const replayPrisma = investigationPrisma({
      replay: { id: first.id, request_digest: stored.request_digest },
    });
    const again = await assignService(replayPrisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW);
    expect(again).toEqual({ id: first.id, replayed: true });
  });

  it('US-60.1: the assignment never writes the allegation learner_status', async () => {
    const prisma = investigationPrisma() as ReturnType<typeof investigationPrisma> & {
      conduct_allegations: { update?: jest.Mock };
    };
    prisma.conduct_allegations.update = jest.fn();
    await assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW);
    expect(prisma.conduct_allegations.update).not.toHaveBeenCalled();
  });

  it('US-60.1: emergency or protective action never updates an allegation or removes evidence', () => {
    // The protective-measure and review write paths touch only their own
    // append-only tables and the audit log.
    for (const file of [
      'conduct-protective-measure.service.ts',
      'conduct-measure-review.service.ts',
      'conduct-investigation-gate.ts',
    ]) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source).not.toMatch(/conduct_allegations\.(update|updateMany|delete|deleteMany|upsert)/);
      expect(source).not.toMatch(/conduct_evidence_items\.(update|updateMany|delete|deleteMany)/);
      expect(source).not.toMatch(/learner_status\s*:/);
    }
  });
});
