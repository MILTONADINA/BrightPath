import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignInvestigatorDto } from '../dto/conduct-investigation.dto';
import { ConductInvestigationService } from './conduct-investigation.service';
import { CreateProtectiveMeasureDto } from '../dto/conduct-protective-measure.dto';
import { ConductMeasureReviewDto } from '../dto/conduct-measure-review.dto';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import { ConductMeasureReviewService } from './conduct-measure-review.service';
import { assertInvestigationPreconditions } from './conduct-investigation-gate';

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

describe('US-60.1 triage before investigation', () => {
  it('US-60.1: no triage leads to refusal - an untriaged case cannot get an investigator', async () => {
    const prisma = investigationPrisma({ allegation: null });
    await expect(
      assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.CONDUCT_INVESTIGATION_TRIAGE_REQUIRED,
    });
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
    const first = await assignService(prisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    const stored = prisma.conduct_investigations.create.mock.calls[0][0]
      .data as {
      policy_version_id: string;
      request_digest: string;
    };
    expect(stored.policy_version_id).toBe('pv-1');
    const replayPrisma = investigationPrisma({
      replay: { id: first.id, request_digest: stored.request_digest },
    });
    const again = await assignService(replayPrisma).assign(
      TENANT,
      ACTOR,
      CASE_ID,
      ASSIGN_DTO,
      NOW,
    );
    expect(again).toEqual({ id: first.id, replayed: true });
  });

  it('US-60.1: the assignment never writes the allegation learner_status', async () => {
    const prisma = investigationPrisma() as ReturnType<
      typeof investigationPrisma
    > & {
      conduct_allegations: { update?: jest.Mock };
    };
    prisma.conduct_allegations.update = jest.fn();
    await assignService(prisma).assign(TENANT, ACTOR, CASE_ID, ASSIGN_DTO, NOW);
    expect(prisma.conduct_allegations.update).not.toHaveBeenCalled();
  });

  it('US-60.1 behaviour: recording and reviewing a measure and the investigation gate never write an allegation, evidence or learner status', async () => {
    const AUTHORITY = '77777777-7777-4777-8777-777777777777';
    const REVIEWER = '88888888-8888-4888-8888-888888888888';
    const hours = (h: number) => new Date(NOW.getTime() + h * 3600_000);
    const calls: Array<{ model: string; method: string; args: unknown }> = [];
    const answers: Record<
      string,
      Record<string, (args: unknown) => unknown>
    > = {
      behavior_incidents: {
        findFirst: () => ({ id: CASE_ID, student_id: 'st-1' }),
      },
      students: { findFirst: () => ({ id: 'st-1', organization_id: ORG }) },
      conduct_safety_assignments: {
        findFirst: () => ({ id: 'sa-1' }),
        findMany: () => [{ organization_id: ORG }],
      },
      conduct_protective_measures: {
        create: (args) => ({ id: 'pm-1', ...(args as { data: object }).data }),
        findFirst: (args) =>
          (args as { where: { id?: string } }).where.id === 'pm-1'
            ? {
                id: 'pm-1',
                tenant_id: TENANT,
                organization_id: ORG,
                behavior_incident_id: CASE_ID,
                intent_id: INTENT,
                request_digest: 'd'.repeat(64),
                action: 'monitoring',
                safety_authority_id: AUTHORITY,
                created_by: AUTHORITY,
                created_at: hours(-48),
                review_by: hours(-1),
                expires_at: hours(24),
              }
            : null,
      },
      conduct_conflict_checks: {
        findFirst: () => ({ conflict_declared: false }),
      },
      conduct_measure_reviews: {
        create: (args) => ({ id: 'rev-1', ...(args as { data: object }).data }),
      },
      conduct_allegations: { findFirst: () => ({ id: 'alg-1' }) },
      conduct_policy_versions: { findFirst: () => POLICY },
      ...auditFactsFake(),
      audit_logs: { create: () => ({}) },
    };
    const prisma: object = new Proxy(
      {},
      {
        get(_target, model) {
          if (typeof model !== 'string' || model === 'then') return undefined;
          // The chained audit fact's per-tenant lock (feature 15 FR-003).
          if (model === '$executeRaw') return () => Promise.resolve(0);
          if (model === '$transaction') {
            return (run: (tx: unknown) => unknown) => run(prisma);
          }
          return new Proxy(
            {},
            {
              get(_m, method) {
                return async (args: unknown) => {
                  calls.push({ model, method: String(method), args });
                  const answer = answers[model]?.[String(method)];
                  if (answer) return answer(args);
                  return String(method) === 'findMany' ? [] : null;
                };
              },
            },
          );
        },
      },
    );

    await expect(
      new ConductProtectiveMeasureService(prisma as PrismaService).record(
        TENANT,
        AUTHORITY,
        CASE_ID,
        {
          intent_id: INTENT,
          action: 'monitoring',
          reason_code: 'risk_reassessed',
          review_by: hours(24).toISOString(),
          expires_at: hours(72).toISOString(),
        } as CreateProtectiveMeasureDto,
        NOW,
      ),
    ).resolves.toMatchObject({ id: 'pm-1', replayed: false });
    await expect(
      new ConductMeasureReviewService(prisma as PrismaService).review(
        TENANT,
        REVIEWER,
        'pm-1',
        {
          intent_id: INTENT,
          decision: 'continue',
          reason_code: 'risk_reassessed',
        } as ConductMeasureReviewDto,
        NOW,
      ),
    ).resolves.toMatchObject({ replayed: false });
    await expect(
      assertInvestigationPreconditions(
        prisma as PrismaService,
        TENANT,
        ORG,
        CASE_ID,
        NOW,
      ),
    ).resolves.toEqual({ policyVersionId: POLICY.id });

    const writes = calls.filter(({ method }) =>
      /^(create|update|upsert|delete)/.test(method),
    );
    expect(
      writes.map(({ model, method }) => `${model}.${method}`).sort(),
    ).toEqual(
      [
        'audit_logs.create',
        'audit_logs.create',
        'audit_facts.create',
        'audit_facts.create',
        'conduct_measure_reviews.create',
        'conduct_protective_measures.create',
      ].sort(),
    );
    const allegationCalls = calls.filter(
      ({ model }) => model === 'conduct_allegations',
    );
    expect(allegationCalls.map(({ method }) => method)).toEqual(['findFirst']);
    expect(calls.some(({ model }) => model === 'conduct_evidence_items')).toBe(
      false,
    );
    expect(
      JSON.stringify(writes, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      ),
    ).not.toContain('learner_status');
  });

  it('US-60.1: emergency or protective action never updates an allegation or removes evidence', () => {
    // The protective-measure and review write paths touch only their own
    // append-only tables and the audit log; each module is also driven in the
    // behaviour test above.
    for (const source of [
      readFileSync(
        join(__dirname, 'conduct-protective-measure.service.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'conduct-measure-review.service.ts'),
        'utf8',
      ),
      readFileSync(join(__dirname, 'conduct-investigation-gate.ts'), 'utf8'),
    ]) {
      expect(source).not.toMatch(
        /conduct_allegations\.(update|updateMany|delete|deleteMany|upsert)/,
      );
      expect(source).not.toMatch(
        /conduct_evidence_items\.(update|updateMany|delete|deleteMany)/,
      );
      expect(source).not.toMatch(/learner_status\s*:/);
    }
  });
});
