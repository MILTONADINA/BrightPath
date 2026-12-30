import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CONDUCT_RETENTION_OPERATOR_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';
import { ExecuteRetentionPlanDto } from '../dto/conduct-retention.dto';
import { ConductAggregateService } from './conduct-aggregate.service';
import { ConductGateError } from './conduct-errors';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { ConductRetentionRunService } from './conduct-retention-run.service';
import { assertInvestigationPreconditions } from './conduct-investigation-gate';
import { assertOutcomePermittedByPolicy } from './conduct-outcome-policy.gate';
import {
  assertPolicyCoversDecision,
  selectCompetentPolicy,
  type ConductPolicyVersion,
} from './conduct-policy-version.policy';
import {
  assertNotHeld,
  executeRetentionPlan,
  suppressSmallCells,
  type RetentionPlan,
} from './conduct-retention.policy';

/**
 * Feature 60 proof rows FR-014 (retention) and FR-015 (versioned policy).
 * Real policies and services; only Prisma is stubbed.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const OPERATOR = '00000000-0000-4000-8000-0000000000aa';
const REVIEWER = '00000000-0000-4000-8000-0000000000bb';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const NOW = new Date('2026-11-12T08:00:00Z');

const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof ConductGateError ? e.code : `other:${String(e)}`;
  }
  return undefined;
};
const bodyCode = async (p: Promise<unknown>) => {
  const e = (await p.catch((x: unknown) => x)) as {
    getResponse?: () => { code?: string };
  };
  return e.getResponse?.().code;
};

describe('feature 60 FR-014 retention', () => {
  const plan = (steps: RetentionPlan['steps']): RetentionPlan => ({
    id: 'plan-1',
    approvedBy: REVIEWER,
    legalBasisRef: 'LB-08 retention schedule',
    steps,
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: one plan ends every copy in a completed or explicit-exception state, and a legal hold wins over a purge', () => {
    const outcomes = executeRetentionPlan(
      plan([
        { copy: 'evidence', action: 'purge', itemId: 'e1' },
        { copy: 'evidence', action: 'purge', itemId: 'e2' },
        { copy: 'projection', action: 'purge', itemId: 'e1' },
        { copy: 'export', action: 'seal', itemId: 'e3' },
        { copy: 'backup', action: 'purge', itemId: 'e1' },
        { copy: 'evidence', action: 'retain', itemId: 'e4' },
      ]),
      new Set(['e2']),
    );
    expect(outcomes.map((o) => [o.copy, o.itemId, o.state])).toEqual([
      ['evidence', 'e1', 'purged'],
      ['evidence', 'e2', 'retained_held'],
      ['projection', 'e1', 'purged'],
      ['export', 'e3', 'sealed'],
      ['backup', 'e1', 'exception_backup_pending'],
      ['evidence', 'e4', 'retained'],
    ]);
    expect(codeOf(() => assertNotHeld('e2', new Set(['e2'])))).toBe(
      'RETENTION_HELD',
    );
    expect(codeOf(() => assertNotHeld('e1', new Set(['e2'])))).toBeUndefined();
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: sealing denies ordinary access but is reported as sealed, never as deleted', () => {
    const [sealed] = executeRetentionPlan(
      plan([{ copy: 'evidence', action: 'seal', itemId: 'e1' }]),
      new Set(),
    );
    expect(sealed).toMatchObject({
      state: 'sealed',
      ordinaryReadAllowed: false,
    });
    expect(sealed.state).not.toBe('purged');
    const [held] = executeRetentionPlan(
      plan([{ copy: 'evidence', action: 'seal', itemId: 'e1' }]),
      new Set(['e1']),
    );
    expect(held.state).toBe('sealed');
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: no legal retention period is invented, a plan without an approver, legal basis or steps is refused', () => {
    const step = [
      { copy: 'evidence' as const, action: 'purge' as const, itemId: 'e1' },
    ];
    expect(
      codeOf(() =>
        executeRetentionPlan({ ...plan(step), legalBasisRef: ' ' }, new Set()),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        executeRetentionPlan({ ...plan(step), approvedBy: '' }, new Set()),
      ),
    ).toBe('POLICY_MISSING');
    expect(codeOf(() => executeRetentionPlan(plan([]), new Set()))).toBe(
      'POLICY_MISSING',
    );
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: aggregate cells below the policy threshold are suppressed and a lone small cell cannot be recovered by differencing, with no default threshold', () => {
    const cells = [
      { label: 'allegation', count: 40 },
      { label: 'substantiated', count: 2 },
      { label: 'dismissed', count: 9 },
    ];
    const out = suppressSmallCells(cells, 5);
    expect(out.find((c) => c.label === 'substantiated')?.count).toBeNull();
    expect(out.find((c) => c.label === 'dismissed')?.count).toBeNull();
    expect(out.find((c) => c.label === 'allegation')?.count).toBe(40);
    expect(codeOf(() => suppressSmallCells(cells, undefined))).toBe(
      'POLICY_MISSING',
    );
    expect(codeOf(() => suppressSmallCells(cells, 0))).toBe('POLICY_MISSING');
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: the aggregate read refuses without a configured threshold and withholds small cells, under tenant and school predicates', async () => {
    const build = (threshold: number | null) => {
      const prisma: Record<string, any> = {
        user_roles: {
          findMany: jest.fn(async () => [
            { role: UserRole.ADMIN, organization_id: SCHOOL },
          ]),
        },
        organizations: { findFirst: jest.fn(async () => ({ id: SCHOOL })) },
        conduct_policy_versions: {
          findFirst: jest.fn(async () => ({
            id: 'p',
            organization_id: SCHOOL,
            jurisdiction: 'KE',
            effective_from: new Date('2026-01-01'),
            effective_until: null,
            appeal_window_days: 14,
            proof_standard: 'x',
            aggregate_min_cell_size: threshold,
            allowed_outcome_types: [],
          })),
        },
        conduct_allegations: {
          groupBy: jest.fn(async () => [
            { learner_status: 'allegation', _count: { _all: 30 } },
            { learner_status: 'substantiated', _count: { _all: 1 } },
          ]),
        },
      };
      return {
        prisma,
        service: new ConductAggregateService(
          prisma as unknown as PrismaService,
          new ConductPolicyVersionService(prisma as unknown as PrismaService),
        ),
      };
    };
    const none = build(null);
    expect(
      await bodyCode(
        none.service.learnerStatusCells(TENANT, OPERATOR, SCHOOL, NOW),
      ),
    ).toBe('POLICY_MISSING');
    const ok = build(3);
    const result = await ok.service.learnerStatusCells(
      TENANT,
      OPERATOR,
      SCHOOL,
      NOW,
    );
    expect(
      result.cells.find((c) => c.label === 'substantiated')?.count,
    ).toBeNull();
    expect(
      ok.prisma.conduct_allegations.groupBy.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: SCHOOL });
    const foreign = build(3);
    foreign.prisma.organizations.findFirst.mockResolvedValue({
      id: SCHOOL_B,
    } as never);
    await expect(
      foreign.service.learnerStatusCells(TENANT, OPERATOR, SCHOOL_B, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  function buildRun(
    opts: {
      capability?: boolean;
      held?: string[];
      reviewer?: boolean;
      replay?: unknown;
    } = {},
  ) {
    const created: Record<string, any> = {};
    const prisma: Record<string, any> = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      organizations: { findFirst: jest.fn(async () => ({ id: SCHOOL })) },
      conduct_safety_assignments: {
        findFirst: jest.fn(async () =>
          opts.capability === false ? null : { id: 'cap-1' },
        ),
      },
      profiles: {
        findFirst: jest.fn(async () =>
          opts.reviewer === false ? null : { id: REVIEWER },
        ),
      },
      conduct_retention_runs: {
        findFirst: jest.fn(async () => opts.replay ?? null),
        create: jest.fn(async (a: any) => {
          created.data = a.data;
          return { id: 'run-1' };
        }),
      },
      conduct_evidence_items: {
        findMany: jest.fn(async (a: any) =>
          a.where.id.in.map((id: string) => ({ id })),
        ),
      },
      conduct_legal_holds: {
        findMany: jest.fn(async () =>
          (opts.held ?? []).map((item_id) => ({ item_id })),
        ),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(prisma),
    );
    return {
      prisma,
      created,
      service: new ConductRetentionRunService(
        prisma as unknown as PrismaService,
      ),
    };
  }
  const runDto = (over: Record<string, unknown> = {}) =>
    Object.assign(new ExecuteRetentionPlanDto(), {
      intent_id: '66666666-6666-4666-8666-666666666666',
      organization_id: SCHOOL,
      reviewed_by: REVIEWER,
      legal_basis_ref: 'LB-08 schedule',
      steps: [
        { copy: 'evidence', action: 'purge', item_id: 'e1' },
        { copy: 'evidence', action: 'purge', item_id: 'e2' },
        { copy: 'projection', action: 'seal', item_id: 'e3' },
      ],
      ...over,
    });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: a separately authorized operator runs one reviewed plan, a held copy stays retained and the run is partial with an in-transaction audit', async () => {
    const { service, created, prisma } = buildRun({ held: ['e2'] });
    const result = await service.execute(TENANT, OPERATOR, runDto());
    expect(result.partial).toBe(true);
    expect(result.outcomes.map((o) => o.state)).toEqual([
      'purged',
      'retained_held',
      'sealed',
    ]);
    expect(created.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      executed_by: OPERATOR,
      reviewed_by: REVIEWER,
      partial: true,
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.conduct_legal_holds.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: refuse_if_held turns a hold into a refusal and nothing is persisted', async () => {
    const { service, prisma } = buildRun({ held: ['e2'] });
    expect(
      await bodyCode(
        service.execute(TENANT, OPERATOR, runDto({ refuse_if_held: true })),
      ),
    ).toBe('RETENTION_HELD');
    expect(prisma.conduct_retention_runs.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0743-RETENTION-001 FR-014: an operator without the retention capability, a self-review and an inactive reviewer are all refused before any effect', async () => {
    const noCap = buildRun({ capability: false });
    await expect(
      noCap.service.execute(TENANT, OPERATOR, runDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      noCap.prisma.conduct_safety_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      capability: CONDUCT_RETENTION_OPERATOR_CAPABILITY,
    });
    const self = buildRun();
    expect(
      await bodyCode(
        self.service.execute(
          TENANT,
          OPERATOR,
          runDto({ reviewed_by: OPERATOR }),
        ),
      ),
    ).toBe('SEPARATION_VIOLATION');
    const inactive = buildRun({ reviewer: false });
    expect(
      await bodyCode(inactive.service.execute(TENANT, OPERATOR, runDto())),
    ).toBe('POLICY_MISSING');
    for (const r of [noCap, self, inactive])
      expect(r.prisma.conduct_retention_runs.create).not.toHaveBeenCalled();
  });
});

describe('feature 60 FR-015 versioned conduct policy', () => {
  const policy: ConductPolicyVersion = {
    id: 'policy-1',
    jurisdiction: 'KE',
    schoolAuthorityId: 'auth-1',
    effectiveFrom: '2026-01-01T00:00:00Z',
    effectiveUntil: null,
    approvedAt: '2025-12-01T00:00:00Z',
    violationVocabulary: ['disruption'],
    proofStandard: 'balance_of_probabilities',
    decisionAuthority: 'hearing_panel',
    outcomeRule: 'list_v2',
    durationRule: 'max_30_days',
    repeatTreatment: 'escalate',
    academicIntegrityTreatment: 'separate_review',
    restorativeOptionAvailable: false,
    appealWindowDays: 14,
    allowedOutcomeTypes: ['warning'],
  };

  it('BP-BLUEPRINT-0744-001 FR-015: a complete current version covers the decision, an expired one denies', () => {
    expect(assertPolicyCoversDecision(policy, NOW)).toBe(policy);
    expect(
      codeOf(() =>
        assertPolicyCoversDecision(
          { ...policy, effectiveUntil: '2026-11-01T00:00:00Z' },
          NOW,
        ),
      ),
    ).toBe('POLICY_EXPIRED');
  });

  it('BP-BLUEPRINT-0744-001 FR-015: each missing element denies by name and nothing is defaulted, including an undecided restorative option', () => {
    const missing: [keyof ConductPolicyVersion, unknown][] = [
      ['violationVocabulary', []],
      ['proofStandard', null],
      ['decisionAuthority', ' '],
      ['outcomeRule', null],
      ['durationRule', null],
      ['repeatTreatment', null],
      ['academicIntegrityTreatment', null],
      ['restorativeOptionAvailable', null],
      ['appealWindowDays', null],
    ];
    for (const [key, value] of missing) {
      let message = '';
      try {
        assertPolicyCoversDecision(
          { ...policy, [key]: value } as ConductPolicyVersion,
          NOW,
        );
      } catch (e) {
        expect((e as ConductGateError).code).toBe('POLICY_MISSING');
        message = (e as Error).message;
      }
      expect(message).toContain(String(key));
    }
  });

  it('BP-BLUEPRINT-0744-001 FR-015: the competent version is chosen by jurisdiction and school authority, and none selects no example rule', () => {
    const newer = {
      ...policy,
      id: 'policy-2',
      effectiveFrom: '2026-06-01T00:00:00Z',
    };
    const other = {
      ...policy,
      id: 'policy-x',
      jurisdiction: 'UG',
      effectiveFrom: '2026-09-01T00:00:00Z',
    };
    const unapproved = {
      ...policy,
      id: 'policy-y',
      effectiveFrom: '2026-10-01T00:00:00Z',
      approvedAt: null,
    };
    expect(
      selectCompetentPolicy(
        [policy, newer, other, unapproved],
        'KE',
        'auth-1',
        NOW,
      ).id,
    ).toBe('policy-2');
    expect(
      codeOf(() => selectCompetentPolicy([policy], 'TZ', 'auth-1', NOW)),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() => selectCompetentPolicy([policy], 'KE', 'auth-2', NOW)),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        selectCompetentPolicy(
          [{ ...policy, effectiveUntil: '2026-11-01T00:00:00Z' }],
          'KE',
          'auth-1',
          NOW,
        ),
      ),
    ).toBe('POLICY_EXPIRED');
  });

  it('BP-BLUEPRINT-0744-001 FR-015: only the dependent decision refuses, an outcome without a policy is denied naming the element while intake is untouched', async () => {
    const stub = (policyRow: unknown) =>
      ({
        students: {
          findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
        },
        conduct_policy_versions: { findFirst: jest.fn(async () => policyRow) },
      }) as never;
    expect(
      await bodyCode(
        assertOutcomePermittedByPolicy(
          stub(null),
          TENANT,
          's1',
          'warning',
          NOW,
        ),
      ),
    ).toBe('POLICY_MISSING');
    const failure = await assertOutcomePermittedByPolicy(
      stub(null),
      TENANT,
      's1',
      'warning',
      NOW,
    ).catch((e: unknown) => e);
    expect(
      JSON.stringify((failure as { getResponse: () => unknown }).getResponse()),
    ).toContain('allowedOutcomeTypes');

    const investigation = {
      conduct_allegations: { findFirst: jest.fn(async () => ({ id: 'a1' })) },
      conduct_policy_versions: { findFirst: jest.fn(async () => null) },
    } as unknown as PrismaService;
    expect(
      await bodyCode(
        assertInvestigationPreconditions(
          investigation,
          TENANT,
          SCHOOL,
          'inc-1',
          NOW,
        ),
      ),
    ).toBe('POLICY_MISSING');
  });

  it('BP-BLUEPRINT-0744-001 FR-015: the active-policy lookup is predicated on tenant and school and ignores a version that has expired or not started', async () => {
    const findFirst = jest.fn(async () => null);
    const service = new ConductPolicyVersionService({
      conduct_policy_versions: { findFirst },
    } as unknown as PrismaService);
    await expect(
      service.activeForSchool(TENANT, SCHOOL, NOW),
    ).resolves.toBeNull();
    expect(findFirst.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        effective_from: { lte: NOW },
        OR: [{ effective_until: null }, { effective_until: { gt: NOW } }],
      },
      orderBy: { effective_from: 'desc' },
    });
  });
});
