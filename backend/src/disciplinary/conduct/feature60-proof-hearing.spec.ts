import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductAllegationDecisionService } from './conduct-allegation-decision.service';
import { assertEveryAllegationDecided } from './conduct-allegation-finalize.gate';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { ConductGateError } from './conduct-errors';
import {
  assertHearingBinding,
  type HearingReceiptFact,
} from './conduct-hearing-binding.policy';
import {
  assertFairProcessForFinding,
  decideAllegations,
  type HearingFinalizeInput,
} from './conduct-hearing-finding.policy';
import { assertHearingReceiptsBind } from './conduct-hearing-receipt.gate';
import { assertSanctionExecutable } from './conduct-outcome-execution.gate';
import {
  assertExecutionAllowed,
  buildFineObligation,
  type ExecutionContext,
} from './conduct-outcome-execution.policy';
import { assertOutcomePermittedByPolicy } from './conduct-outcome-policy.gate';
import {
  assertObligationKindEnabled,
  assertSeparateObligationApprover,
  assertSupportRecordMatches,
  ConductObligationRefusal,
} from './conduct-outcome-obligation.policy';
import {
  assertAppealTimely,
  assertReviewerEligible,
  projectAfterAppeal,
} from './conduct-appeal.policy';

/**
 * Feature 60 proof rows FR-006, FR-007, FR-010, FR-011, FR-012 and FR-013.
 * Real policies, gates and services; only Prisma is stubbed.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const ACTOR = '00000000-0000-4000-8000-0000000000aa';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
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

const notice: HearingReceiptFact = {
  receiptKind: 'notice_delivered',
  partyRole: null,
  accessible: true,
  deliveredOn: '2026-11-10',
};
const learnerPresent: HearingReceiptFact = {
  receiptKind: 'participant_present',
  partyRole: 'learner',
  accessible: true,
  deliveredOn: null,
};
const advocatePresent: HearingReceiptFact = {
  ...learnerPresent,
  partyRole: 'advocate',
};
const learnerAbsent: HearingReceiptFact = {
  ...learnerPresent,
  receiptKind: 'absence_recorded',
};

describe('feature 60 FR-006 hearing binding', () => {
  it('BP-BLUEPRINT-0739-001 FR-006: a hearing binds to accessible notice delivered by the hearing day plus the learner and advocate participation', () => {
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [
          notice,
          learnerPresent,
          advocatePresent,
        ]),
      ),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [learnerPresent, advocatePresent]),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [
          { ...notice, accessible: false },
          learnerPresent,
          advocatePresent,
        ]),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [
          { ...notice, deliveredOn: '2026-11-13' },
          learnerPresent,
          advocatePresent,
        ]),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('BP-BLUEPRINT-0739-001 FR-006: absence is never inferred as waiver, only a recorded absence after accessible notice counts', () => {
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [notice, advocatePresent]),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [
          notice,
          learnerAbsent,
          advocatePresent,
        ]),
      ),
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0739-001 FR-006: a required accommodation must be provided before the hearing can be finalized', () => {
    const required: HearingReceiptFact = {
      ...notice,
      receiptKind: 'accommodation_required',
      deliveredOn: null,
    };
    const provided: HearingReceiptFact = {
      ...required,
      receiptKind: 'accommodation_provided',
    };
    const base = [notice, learnerPresent, advocatePresent];
    expect(
      codeOf(() => assertHearingBinding('2026-11-12', [...base, required])),
    ).toBe('ACCOMMODATION_MISSING');
    expect(
      codeOf(() =>
        assertHearingBinding('2026-11-12', [...base, required, provided]),
      ),
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0739-001 FR-006: the receipt gate reads the hearing receipts under the tenant and hearing and refuses an unbound hearing with a 422 code', async () => {
    const findMany = jest.fn(async () => [] as unknown[]);
    const prisma = {
      conduct_hearing_receipts: { findMany },
    } as unknown as PrismaService;
    const failure = await assertHearingReceiptsBind(
      prisma,
      TENANT,
      'h1',
      new Date('2026-11-12T00:00:00Z'),
    ).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(UnprocessableEntityException);
    expect(await bodyCode(Promise.reject(failure))).toBe('NOTICE_MISSING');
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: TENANT, hearing_id: 'h1' },
    });
  });

  it('BP-BLUEPRINT-0739-001 FR-006: an impartial current panel and the proof standard decide each allegation with reasons and dissent', () => {
    const input: HearingFinalizeInput = {
      noticeDelivered: true,
      accessibleNotice: true,
      responseOpportunityGiven: true,
      accommodationRequired: false,
      accommodationProvided: false,
      advocatePresent: true,
      panel: [{ memberId: 'p1', conflicted: false, current: true }],
      proofStandard: 'balance_of_probabilities',
      allegations: [
        {
          allegationId: 'a1',
          decision: 'substantiated',
          reasons: 'Footage and two accounts agree.',
          proofStandardMet: true,
          dissent: 'Member B disagrees on severity.',
        },
      ],
    };
    expect(decideAllegations(input)[0]).toMatchObject({
      allegationId: 'a1',
      reasons: 'Footage and two accounts agree.',
      dissent: 'Member B disagrees on severity.',
    });
    expect(
      codeOf(() =>
        decideAllegations({
          ...input,
          panel: [{ memberId: 'p1', conflicted: true, current: true }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
    expect(
      codeOf(() =>
        decideAllegations({
          ...input,
          panel: [{ memberId: 'p1', conflicted: false, current: false }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
    expect(
      codeOf(() => decideAllegations({ ...input, proofStandard: null })),
    ).toBe('POLICY_MISSING');
  });
});

describe('feature 60 FR-010 fair-process gate before a finding', () => {
  const fair = {
    noticeDelivered: true,
    accessibleNotice: true,
    responseOpportunityGiven: true,
    accommodationRequired: false,
    accommodationProvided: false,
    advocatePresent: true,
  };
  it('BP-BLUEPRINT-0743-001 FR-010: a finding is refused without accessible notice, a response opportunity or an authorized advocate', () => {
    expect(codeOf(() => assertFairProcessForFinding(fair))).toBeUndefined();
    expect(
      codeOf(() =>
        assertFairProcessForFinding({ ...fair, noticeDelivered: false }),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertFairProcessForFinding({ ...fair, accessibleNotice: false }),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertFairProcessForFinding({
          ...fair,
          responseOpportunityGiven: false,
        }),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertFairProcessForFinding({ ...fair, advocatePresent: false }),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('BP-BLUEPRINT-0743-001 FR-010: an approved exception id lets the finding proceed, a blank one does not', () => {
    const none = { ...fair, noticeDelivered: false, advocatePresent: false };
    expect(
      codeOf(() =>
        assertFairProcessForFinding({ ...none, approvedExceptionId: 'EXC-1' }),
      ),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        assertFairProcessForFinding({ ...none, approvedExceptionId: '  ' }),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertFairProcessForFinding({
          ...fair,
          accommodationRequired: true,
          approvedExceptionId: 'EXC-1',
        }),
      ),
    ).toBe('ACCOMMODATION_MISSING');
  });
});

describe('feature 60 FR-011 per-allegation findings', () => {
  const approvedPolicy = {
    id: 'policy-1',
    proof_standard: 'balance_of_probabilities',
  };
  function build(
    opts: {
      conflict?: { conflict_declared: boolean } | null;
      policy?: unknown;
    } = {},
  ) {
    const created: Record<string, any> = {};
    const prisma: Record<string, any> = {
      disciplinary_hearings: {
        findFirst: jest.fn(async () => ({
          incident_id: 'inc-1',
          is_final: false,
        })),
      },
      conduct_allegations: {
        findFirst: jest.fn(async () => ({ id: 'a1', organization_id: SCHOOL })),
        findMany: jest.fn(),
      },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      conduct_hearing_allegation_decisions: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
        create: jest.fn(async (a: any) => {
          created.data = a.data;
          return { id: 'dec-1' };
        }),
      },
      conduct_conflict_checks: {
        findFirst: jest.fn(async () =>
          opts.conflict === undefined
            ? { conflict_declared: false }
            : opts.conflict,
        ),
      },
      conduct_policy_versions: {
        findFirst: jest.fn(async () => {
          if (opts.policy === undefined)
            return {
              id: 'policy-1',
              organization_id: SCHOOL,
              jurisdiction: 'KE',
              effective_from: new Date('2026-01-01'),
              effective_until: null,
              appeal_window_days: 14,
              proof_standard: approvedPolicy.proof_standard,
              aggregate_min_cell_size: 3,
              allowed_outcome_types: ['warning'],
            };
          return opts.policy;
        }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(prisma),
    );
    const service = new ConductAllegationDecisionService(
      prisma as unknown as PrismaService,
      new ConductPolicyVersionService(prisma as unknown as PrismaService),
    );
    return { service, prisma, created };
  }
  const dto = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: 'i1',
      allegation_id: 'a1',
      decision: 'substantiated',
      reasons: 'Two consistent accounts.',
      proof_standard_met: true,
      ...over,
    }) as never;

  it('BP-BLUEPRINT-0743-FINDING-001 FR-011: a decision is recorded per allegation with reasons under the approved proof standard and audited atomically', async () => {
    const { service, created, prisma } = build();
    await expect(
      service.record(TENANT, ACTOR, 'h1', dto(), NOW),
    ).resolves.toEqual({ id: 'dec-1', replayed: false });
    expect(created.data).toMatchObject({
      tenant_id: TENANT,
      allegation_id: 'a1',
      policy_version_id: 'policy-1',
      reasons: 'Two consistent accounts.',
      decided_by: ACTOR,
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0743-FINDING-001 FR-011: a conflicted or unchecked decision maker, a missing proof standard, missing reasons or an unmet standard cannot yield guilt', async () => {
    for (const [opts, over, code] of [
      [{ conflict: { conflict_declared: true } }, {}, 'CONFLICT_DECLARED'],
      [{ conflict: null }, {}, 'CONFLICT_UNDECLARED'],
      [{ policy: null }, {}, 'POLICY_MISSING'],
      [{}, { reasons: '  ' }, 'REASONS_MISSING'],
      [{}, { proof_standard_met: false }, 'PROOF_NOT_MET'],
    ] as const) {
      const { service, prisma } = build(opts as never);
      expect(
        await bodyCode(service.record(TENANT, ACTOR, 'h1', dto(over), NOW)),
      ).toBe(code);
      expect(
        prisma.conduct_hearing_allegation_decisions.create,
      ).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0743-FINDING-001 FR-011: a dismissal is not guilt and does not silently sanction, and a final hearing takes no more decisions', async () => {
    const guilt = decideAllegations({
      noticeDelivered: true,
      accessibleNotice: true,
      responseOpportunityGiven: true,
      accommodationRequired: false,
      accommodationProvided: false,
      advocatePresent: true,
      panel: [{ memberId: 'p1', conflicted: false, current: true }],
      proofStandard: 'x',
      allegations: [
        {
          allegationId: 'a1',
          decision: 'dismissed',
          reasons: 'Withdrawn.',
          proofStandardMet: false,
        },
        {
          allegationId: 'a2',
          decision: 'not_substantiated',
          reasons: 'Unsupported.',
          proofStandardMet: false,
        },
      ],
    });
    expect(guilt.map((g) => g.guiltFound)).toEqual([false, false]);

    const prisma = {
      students: {
        findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
      },
      disciplinary_hearings: {
        findFirst: jest.fn(async () => ({
          is_final: true,
          decision: 'dismissed',
        })),
      },
      conduct_policy_versions: {
        findFirst: jest.fn(async () => ({
          allowed_outcome_types: ['warning'],
        })),
      },
    };
    expect(
      await bodyCode(
        assertSanctionExecutable(
          prisma as never,
          TENANT,
          {
            hearing_id: 'h1',
            incident_id: 'i1',
            student_id: 's1',
            sanction_type: 'warning',
            approved_by: 'approver-1',
            approval_reference: 'APR',
            start_date: '2026-11-13',
          },
          ACTOR,
          { protectedRightsConflict: false, now: NOW },
        ),
      ),
    ).toBe('FINDING_NOT_VALID');

    const final = build();
    final.prisma.disciplinary_hearings.findFirst.mockResolvedValue({
      incident_id: 'i',
      is_final: true,
    } as never);
    await expect(
      final.service.record(TENANT, ACTOR, 'h1', dto(), NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    const missing = build();
    missing.prisma.disciplinary_hearings.findFirst.mockResolvedValue(
      null as never,
    );
    await expect(
      missing.service.record(TENANT, ACTOR, 'h1', dto(), NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-BLUEPRINT-0743-FINDING-001 FR-011: a hearing cannot be finalized until every allegation has its own decision, under tenant and incident predicates', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([{ id: 'a1' }, { id: 'a2' }])
      .mockResolvedValueOnce([{ allegation_id: 'a1' }]);
    const prisma = {
      conduct_allegations: { findMany },
      conduct_hearing_allegation_decisions: { findMany },
    } as unknown as PrismaService;
    expect(
      await bodyCode(
        assertEveryAllegationDecided(prisma, TENANT, 'h1', 'inc-1'),
      ),
    ).toBe('REASONS_MISSING');
    expect(findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      behavior_incident_id: 'inc-1',
    });
    findMany
      .mockReset()
      .mockResolvedValueOnce([{ id: 'a1' }])
      .mockResolvedValueOnce([{ allegation_id: 'a1' }]);
    await expect(
      assertEveryAllegationDecided(prisma, TENANT, 'h1', 'inc-1'),
    ).resolves.toBeUndefined();
  });
});

describe('feature 60 FR-007 and FR-012 outcomes', () => {
  const ctx = (over: Partial<ExecutionContext> = {}): ExecutionContext => ({
    finding: { id: 'f1', status: 'substantiated' },
    outcome: {
      id: 'o1',
      findingId: 'f1',
      approverId: 'approver',
      executorId: 'executor',
      outcomeType: 'warning',
      reason: 'Proportionate to the first offence.',
      localInterval: '2026-11-13..2026-11-15',
      conditions: null,
    },
    policy: { allowedOutcomeTypes: ['warning'] },
    executorHasPermission: true,
    stayActive: false,
    protectedRightsConflict: false,
    ...over,
  });

  it('BP-BLUEPRINT-0740-001 FR-007: an outcome needs a separate approver, a policy-permitted type, a reason and a local interval, and carries no money', () => {
    expect(codeOf(() => assertExecutionAllowed(ctx()))).toBeUndefined();
    const outcome = ctx().outcome;
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ outcome: { ...outcome, executorId: 'approver' } }),
        ),
      ),
    ).toBe('SEPARATION_VIOLATION');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ outcome: { ...outcome, outcomeType: 'expulsion' } }),
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(
      codeOf(() =>
        assertExecutionAllowed(ctx({ outcome: { ...outcome, reason: ' ' } })),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ outcome: { ...outcome, localInterval: '' } }),
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(
      codeOf(() =>
        assertExecutionAllowed(ctx({ outcome: { ...outcome, fine: 50 } })),
      ),
    ).toBe('MONEY_ON_SANCTION');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({
            outcome: { ...outcome, outcomeType: 'counseling' },
            policy: { allowedOutcomeTypes: ['counseling'] },
          }),
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
  });

  it('BP-BLUEPRINT-0740-001 FR-007: a fine is exact decimal money with a currency on its own obligation, never a float', () => {
    const fine = { currency: 'KES', findingId: 'f1', approvalId: 'a1' };
    expect(buildFineObligation({ ...fine, amount: '1500.50' })).toMatchObject({
      amount: '1500.50',
      currency: 'KES',
    });
    for (const amount of ['15.505', '-3', '0', '0.00', 'abc']) {
      expect(codeOf(() => buildFineObligation({ ...fine, amount }))).toBe(
        'MONEY_NOT_DECIMAL',
      );
    }
    expect(
      codeOf(() =>
        buildFineObligation({ ...fine, amount: 12.5 as unknown as string }),
      ),
    ).toBe('MONEY_NOT_DECIMAL');
    expect(
      codeOf(() =>
        buildFineObligation({ ...fine, amount: '10', currency: 'kes' }),
      ),
    ).toBe('MONEY_NOT_DECIMAL');
  });

  it('BP-BLUEPRINT-0740-001 FR-007: support and money obligations are separate records with their own approver, and the financial path is off until a finance operation is named', () => {
    const refusal = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof ConductObligationRefusal ? e.code : 'other';
      }
      return undefined;
    };
    expect(
      refusal(() => assertObligationKindEnabled('support')),
    ).toBeUndefined();
    expect(refusal(() => assertObligationKindEnabled('financial'))).toBe(
      'FINANCIAL_OBLIGATION_DISABLED',
    );
    expect(
      refusal(() =>
        assertSeparateObligationApprover({
          obligationApproverId: 'x',
          outcomeApproverId: 'x',
        }),
      ),
    ).toBe('APPROVER_NOT_SEPARATE');
    expect(
      refusal(() =>
        assertSeparateObligationApprover({
          obligationApproverId: 'x',
          outcomeApproverId: null,
        }),
      ),
    ).toBe('OUTCOME_NOT_APPROVED');
    expect(
      refusal(() =>
        assertSeparateObligationApprover({
          obligationApproverId: 'x',
          outcomeApproverId: 'y',
        }),
      ),
    ).toBeUndefined();
    expect(
      refusal(() =>
        assertSupportRecordMatches({
          supportStudentId: 's2',
          outcomeStudentId: 's1',
        }),
      ),
    ).toBe('SUPPORT_RECORD_MISMATCH');
  });

  it('BP-BLUEPRINT-0740-001 FR-007: with no policy or an unlisted type the sanction is refused and no default sanction list is invented', async () => {
    const prisma = (allowed: string[] | null) =>
      ({
        students: {
          findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
        },
        conduct_policy_versions: {
          findFirst: jest.fn(async () =>
            allowed ? { allowed_outcome_types: allowed } : null,
          ),
        },
      }) as never;
    expect(
      await bodyCode(
        assertOutcomePermittedByPolicy(
          prisma(null),
          TENANT,
          's1',
          'warning',
          NOW,
        ),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      await bodyCode(
        assertOutcomePermittedByPolicy(
          prisma(['warning']),
          TENANT,
          's1',
          'expulsion',
          NOW,
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    await expect(
      assertOutcomePermittedByPolicy(
        prisma(['warning']),
        TENANT,
        's1',
        'warning',
        NOW,
      ),
    ).resolves.toBeUndefined();
  });

  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 FR-012: execution is denied before any effect on a missing permission, an active stay, an overturned finding or a rights conflict', () => {
    expect(
      codeOf(() =>
        assertExecutionAllowed(ctx({ executorHasPermission: false })),
      ),
    ).toBe('EXECUTION_NOT_PERMITTED');
    expect(
      codeOf(() => assertExecutionAllowed(ctx({ stayActive: true }))),
    ).toBe('STAY_ACTIVE');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ finding: { id: 'f1', status: 'overturned' } }),
        ),
      ),
    ).toBe('FINDING_OVERTURNED');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ finding: { id: 'f1', status: 'dismissed' } }),
        ),
      ),
    ).toBe('FINDING_NOT_VALID');
    expect(
      codeOf(() =>
        assertExecutionAllowed(ctx({ protectedRightsConflict: true })),
      ),
    ).toBe('RIGHTS_CONFLICT');
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          ctx({ outcome: { ...ctx().outcome, findingId: 'other' } }),
        ),
      ),
    ).toBe('OUTCOME_NOT_FOR_FINDING');
  });

  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 FR-012: the execution gate reads policy and finding under tenant and school predicates and refuses a missing approver', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
      },
      disciplinary_hearings: {
        findFirst: jest.fn(async () => ({
          is_final: true,
          decision: 'substantiated',
        })),
      },
      conduct_policy_versions: {
        findFirst: jest.fn(async () => ({
          allowed_outcome_types: ['warning'],
        })),
      },
    };
    const sanction = {
      hearing_id: 'h1',
      incident_id: 'i1',
      student_id: 's1',
      sanction_type: 'warning',
      approved_by: 'approver-1',
      approval_reference: 'APR-1',
      start_date: '2026-11-13',
      end_date: '2026-11-15',
    };
    const run = (
      s: typeof sanction & { approved_by: string | null },
      executor: string,
    ) =>
      assertSanctionExecutable(prisma as never, TENANT, s, executor, {
        protectedRightsConflict: false,
        now: NOW,
      });
    await expect(run(sanction, 'executor-1')).resolves.toBeUndefined();
    expect(
      prisma.disciplinary_hearings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      behavior_incidents: {
        tenant_id: TENANT,
        students: { organization_id: SCHOOL },
      },
    });
    expect(
      prisma.conduct_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    expect(
      await bodyCode(run({ ...sanction, approved_by: null }, 'executor-1')),
    ).toBe('EXECUTION_NOT_PERMITTED');
    expect(await bodyCode(run(sanction, 'approver-1'))).toBe(
      'SEPARATION_VIOLATION',
    );
    expect(
      await bodyCode(
        assertSanctionExecutable(
          prisma as never,
          TENANT,
          sanction,
          'executor-1',
          { protectedRightsConflict: true, now: NOW },
        ),
      ),
    ).toBe('RIGHTS_CONFLICT');
  });
});

describe('feature 60 FR-013 appeals', () => {
  const reviewer = {
    id: 'r1',
    conflictChecked: true,
    conflicted: false,
    current: true,
    decidedFirstInstance: false,
    participatedInCase: false,
  };

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: an appeal inside the policy window is timely, after it is refused unless a recorded exception exists', () => {
    const base = { findingDecidedAt: '2026-11-01T00:00:00Z', windowDays: 14 };
    expect(
      codeOf(() =>
        assertAppealTimely({ ...base, appealFiledAt: '2026-11-15T00:00:00Z' }),
      ),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        assertAppealTimely({ ...base, appealFiledAt: '2026-11-15T00:00:01Z' }),
      ),
    ).toBe('APPEAL_OUT_OF_WINDOW');
    expect(
      codeOf(() =>
        assertAppealTimely({
          ...base,
          appealFiledAt: '2026-12-30T00:00:00Z',
          deadlineExceptionId: 'EXC-9',
        }),
      ),
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: stale, conflicted, unchecked or first-instance reviewers are denied', () => {
    expect(codeOf(() => assertReviewerEligible(reviewer))).toBeUndefined();
    expect(
      codeOf(() =>
        assertReviewerEligible({ ...reviewer, conflictChecked: false }),
      ),
    ).toBe('CONFLICT_UNDECLARED');
    for (const over of [
      { conflicted: true },
      { current: false },
      { decidedFirstInstance: true },
      { participatedInCase: true },
    ]) {
      expect(
        codeOf(() => assertReviewerEligible({ ...reviewer, ...over })),
      ).toBe('REVIEWER_CONFLICT');
    }
  });

  function buildFile(
    over: {
      window?: number | null;
      policy?: boolean;
      finalizedAt?: Date | null;
    } = {},
  ) {
    const created: Record<string, any> = {};
    const prisma: Record<string, any> = {
      disciplinary_hearings: {
        findFirst: jest.fn(async () => ({
          id: 'h1',
          incident_id: 'i1',
          decision: 'substantiated',
          is_final: true,
          finalized_at:
            over.finalizedAt === undefined
              ? new Date('2026-11-01T00:00:00Z')
              : over.finalizedAt,
        })),
      },
      behavior_incidents: {
        findFirst: jest.fn(async () => ({ id: 'i1', student_id: 's1' })),
      },
      students: {
        findFirst: jest.fn(async () => ({ id: 's1', organization_id: SCHOOL })),
      },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      conduct_appeals: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async (a: any) => {
          created.data = a.data;
          return { id: 'ap1' };
        }),
      },
      conduct_policy_versions: {
        findFirst: jest.fn(async () =>
          over.policy === false
            ? null
            : {
                id: 'pol-1',
                organization_id: SCHOOL,
                jurisdiction: 'KE',
                effective_from: new Date('2026-01-01'),
                effective_until: null,
                appeal_window_days:
                  over.window === undefined ? 14 : over.window,
                proof_standard: 'x',
                aggregate_min_cell_size: 3,
                allowed_outcome_types: [],
              },
        ),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(prisma),
    );
    const service = new ConductAppealService(
      prisma as unknown as PrismaService,
      new ConductPolicyVersionService(prisma as unknown as PrismaService),
    );
    return { service, prisma, created };
  }
  const fileDto = (over: Record<string, unknown> = {}) =>
    ({ intent_id: 'i1', channel_available: true, ...over }) as never;

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: the appeal service files a timely appeal against the recorded finalization instant and refuses a late or channel-blocked one', async () => {
    const ok = buildFile();
    await expect(
      ok.service.file(
        TENANT,
        ACTOR,
        'h1',
        fileDto(),
        new Date('2026-11-10T00:00:00Z'),
      ),
    ).resolves.toEqual({ id: 'ap1', replayed: false });
    expect(ok.created.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      window_days_applied: 14,
      appellant_user_id: ACTOR,
    });

    const late = buildFile();
    expect(
      await bodyCode(
        late.service.file(
          TENANT,
          ACTOR,
          'h1',
          fileDto(),
          new Date('2026-11-30T00:00:00Z'),
        ),
      ),
    ).toBe('APPEAL_OUT_OF_WINDOW');
    expect(late.prisma.conduct_appeals.create).not.toHaveBeenCalled();
    const excepted = buildFile();
    await expect(
      excepted.service.file(
        TENANT,
        ACTOR,
        'h1',
        fileDto({ deadline_exception_id: 'EXC-1' }),
        new Date('2026-11-30T00:00:00Z'),
      ),
    ).resolves.toMatchObject({ replayed: false });
    const blocked = buildFile();
    expect(
      await bodyCode(
        blocked.service.file(
          TENANT,
          ACTOR,
          'h1',
          fileDto({ channel_available: false }),
          new Date('2026-11-10T00:00:00Z'),
        ),
      ),
    ).toBe('CHANNEL_UNAVAILABLE');
    const outage = buildFile();
    await expect(
      outage.service.file(
        TENANT,
        ACTOR,
        'h1',
        fileDto({ channel_available: false, channel_exception_id: 'OUT-1' }),
        new Date('2026-11-10T00:00:00Z'),
      ),
    ).resolves.toMatchObject({ replayed: false });
    expect(
      await bodyCode(
        buildFile({ window: null }).service.file(
          TENANT,
          ACTOR,
          'h1',
          fileDto(),
          NOW,
        ),
      ),
    ).toBe('POLICY_MISSING');
  });

  function buildDecide(
    check: { conflict_declared: boolean } | null,
    over: {
      presided_by?: string;
      reported_by?: string;
      userCurrent?: boolean;
    } = {},
  ) {
    const created: Record<string, any> = {};
    const prisma: Record<string, any> = {
      conduct_appeals: {
        findFirst: jest.fn(async () => ({
          id: 'ap1',
          organization_id: SCHOOL,
          hearing_id: 'h1',
          behavior_incident_id: 'i1',
          appellant_user_id: 'learner-rep',
        })),
      },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      disciplinary_hearings: {
        findFirst: jest.fn(async () => ({
          presided_by: over.presided_by ?? 'panel-chair',
        })),
      },
      behavior_incidents: {
        findFirst: jest.fn(async () => ({
          reported_by: over.reported_by ?? 'reporter',
        })),
      },
      public_users: {
        findFirst: jest.fn(async () =>
          over.userCurrent === false ? null : { id: ACTOR },
        ),
      },
      conduct_conflict_checks: { findFirst: jest.fn(async () => check) },
      conduct_appeal_decisions: {
        create: jest.fn(async (a: any) => {
          created.data = a.data;
          return { id: 'd1', outcome: a.data.outcome };
        }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(prisma),
    );
    return {
      service: new ConductAppealDecisionService(
        prisma as unknown as PrismaService,
      ),
      prisma,
      created,
    };
  }
  const decideDto = {
    outcome: 'overturned',
    reasons: 'New evidence shows the learner was elsewhere.',
  } as never;

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: a non-conflicted current reviewer records a reasoned decision, and stale, conflicted or first-instance reviewers are denied before any write', async () => {
    const ok = buildDecide({ conflict_declared: false });
    await expect(
      ok.service.decide(TENANT, ACTOR, 'ap1', decideDto),
    ).resolves.toMatchObject({ outcome: 'overturned' });
    expect(ok.created.data).toMatchObject({
      tenant_id: TENANT,
      reviewer_user_id: ACTOR,
      reasons: 'New evidence shows the learner was elsewhere.',
    });
    expect(ok.prisma.audit_logs.create).toHaveBeenCalledTimes(1);

    for (const [check, over, code] of [
      [{ conflict_declared: true }, {}, 'REVIEWER_CONFLICT'],
      [null, {}, 'CONFLICT_UNDECLARED'],
      [
        { conflict_declared: false },
        { userCurrent: false },
        'REVIEWER_CONFLICT',
      ],
      [
        { conflict_declared: false },
        { presided_by: ACTOR },
        'REVIEWER_CONFLICT',
      ],
      [
        { conflict_declared: false },
        { reported_by: ACTOR },
        'REVIEWER_CONFLICT',
      ],
    ] as const) {
      const denied = buildDecide(check as never, over);
      expect(
        await bodyCode(denied.service.decide(TENANT, ACTOR, 'ap1', decideDto)),
      ).toBe(code);
      expect(
        denied.prisma.conduct_appeal_decisions.create,
      ).not.toHaveBeenCalled();
    }
    expect(
      await bodyCode(
        buildDecide({ conflict_declared: false }).service.decide(
          TENANT,
          ACTOR,
          'ap1',
          { outcome: 'upheld', reasons: ' ' } as never,
        ),
      ),
    ).toBe('REASONS_MISSING');
  });

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: an overturn corrects the learner projection while the original finding stays in the lawful history', () => {
    const overturn = {
      id: 'ap1',
      findingId: 'h1',
      outcome: 'overturned' as const,
      reasons: 'Wrong learner.',
      decidedAt: '2026-11-20T00:00:00Z',
      reviewerId: 'r1',
    };
    expect(projectAfterAppeal('h1', 'substantiated', overturn)).toEqual({
      findingStatus: 'overturned',
      correctedByAppealId: 'ap1',
      historyDecisionIds: ['h1', 'ap1'],
    });
    expect(
      projectAfterAppeal('h1', 'substantiated', {
        ...overturn,
        outcome: 'upheld',
      }).findingStatus,
    ).toBe('substantiated');
    expect(
      projectAfterAppeal('h1', 'substantiated', null).historyDecisionIds,
    ).toEqual(['h1']);
    expect(
      codeOf(() =>
        projectAfterAppeal('h1', 'substantiated', {
          ...overturn,
          reasons: ' ',
        }),
      ),
    ).toBe('REASONS_MISSING');
  });

  it('BP-BLUEPRINT-0743-APPEAL-001 FR-013: after an overturn execution of the original outcome is denied while the finding history is retained', () => {
    expect(
      codeOf(() =>
        assertExecutionAllowed({
          finding: { id: 'f1', status: 'overturned' },
          outcome: {
            id: 'o',
            findingId: 'f1',
            approverId: 'a',
            executorId: 'e',
            outcomeType: 'warning',
            reason: 'r',
            localInterval: 'i',
            conditions: null,
          },
          policy: { allowedOutcomeTypes: ['warning'] },
          executorHasPermission: true,
          stayActive: false,
          protectedRightsConflict: false,
        }),
      ),
    ).toBe('FINDING_OVERTURNED');
  });
});
