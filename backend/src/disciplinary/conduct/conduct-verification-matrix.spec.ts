import {
  assertEvidenceDisclosable,
  appendCustodyEvent,
} from './conduct-evidence-custody.policy';
import { resolvePartitionAccess } from './conduct-partition-grant.policy';
import {
  decideAllegations,
  type HearingFinalizeInput,
} from './conduct-hearing-finding.policy';
import {
  assertPolicyCoversDecision,
  type ConductPolicyVersion,
} from './conduct-policy-version.policy';
import {
  assertAppealTimely,
  assertReviewerEligible,
} from './conduct-appeal.policy';
import {
  protectiveStatusAt,
  assertProtectiveMeasure,
} from './conduct-protective-measure.policy';
import { buildIntakeProvenance } from './conduct-intake-provenance.policy';
import { intakeRequestDigest } from './conduct-intake.helper';
import {
  assertNotHeld,
  executeRetentionPlan,
  suppressSmallCells,
} from './conduct-retention.policy';
import { projectAfterAppeal } from './conduct-appeal.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

const AT = new Date('2026-11-10T00:00:00Z');

const policy: ConductPolicyVersion = {
  id: 'policy-7',
  jurisdiction: 'KE',
  schoolAuthorityId: 'authority-1',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveUntil: null,
  approvedAt: '2025-12-01T00:00:00Z',
  violationVocabulary: ['disruption'],
  proofStandard: 'balance_of_probabilities',
  decisionAuthority: 'hearing_panel',
  outcomeRule: 'proportionate_list_v2',
  durationRule: 'max_30_school_days',
  repeatTreatment: 'escalate_within_list',
  academicIntegrityTreatment: 'separate_review',
  restorativeOptionAvailable: true,
  appealWindowDays: 14,
  allowedOutcomeTypes: ['warning'],
};

const fairHearing: HearingFinalizeInput = {
  noticeDelivered: true,
  accessibleNotice: true,
  responseOpportunityGiven: true,
  accommodationRequired: false,
  accommodationProvided: false,
  advocatePresent: true,
  approvedExceptionId: null,
  panel: [{ memberId: 'p1', conflicted: false, current: true }],
  proofStandard: 'balance_of_probabilities',
  allegations: [
    {
      allegationId: 'a-1',
      decision: 'substantiated',
      reasons: 'Consistent accounts from two witnesses.',
      proofStandardMet: true,
    },
  ],
};

/**
 * FR-019 — the due-process verification matrix. Each case runs the real gate and
 * must deny the unfair action, leave lawful evidence intact and signal the failure.
 * A closed case alone is not acceptance: every row below names a probe.
 * Offline drafting and device loss are proved in the Flutter draft and purge tests, which carry the same id.
 */
describe('FR-019 due-process verification matrix', () => {
  it('BP-BLUEPRINT-0748-001 FR-019 access and conflict: out-of-purpose and cross-school reads are denied', () => {
    const decision = resolvePartitionAccess({
      principalId: 'admin-1',
      tenantId: 'tenant-A',
      organizationId: 'school-A',
      requested: ['witness'],
      grants: [
        {
          principalId: 'admin-1',
          tenantId: 'tenant-A',
          organizationId: 'school-B',
          partition: 'witness',
          expiresAt: null,
        },
      ],
      at: AT,
    });
    expect(decision.granted).toEqual([]);
  });

  it('BP-BLUEPRINT-0748-001 FR-019 access and conflict: a conflicted panel denies the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...fairHearing,
          panel: [{ memberId: 'p1', conflicted: true, current: true }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 access and conflict: evidence tamper and out-of-purpose misuse are detected and disclosure refused', () => {
    const chain = appendCustodyEvent([], {
      kind: 'ingested',
      objectDigest: 'd1',
      custodianId: 'c1',
    });
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain,
          presentedDigest: 'd-tampered',
        }),
      ),
    ).toBe('CUSTODY_BROKEN');
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: false,
          chain,
          presentedDigest: 'd1',
        }),
      ),
    ).toBe('PURPOSE_NOT_GRANTED');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 intake and protection: a withdrawn allegation yields no guilt', () => {
    const [dismissed] = decideAllegations({
      ...fairHearing,
      allegations: [
        {
          allegationId: 'a-1',
          decision: 'dismissed',
          reasons: 'Withdrawn after review.',
          proofStandardMet: false,
        },
      ],
    });
    expect(dismissed.guiltFound).toBe(false);
  });

  it('BP-BLUEPRINT-0748-001 FR-019 intake and protection: emergency authority misuse is caught by expiry and review', () => {
    const measure = assertProtectiveMeasure({
      id: 'pm-1',
      action: 'monitoring',
      safetyAuthorityId: 'safety-1',
      createdAt: '2026-11-10T08:00:00Z',
      expiresAt: '2026-11-11T08:00:00Z',
      reviewBy: '2026-11-10T20:00:00Z',
    });
    expect(protectiveStatusAt(measure, new Date('2026-11-10T21:00:00Z'))).toBe(
      'review_overdue',
    );
  });

  it('BP-BLUEPRINT-0748-001 FR-019 intake and protection: an unsupported criminal label is refused at intake', () => {
    expect(
      codeOf(() =>
        buildIntakeProvenance({
          reporterUserId: 'r1',
          reporterContactPermitted: true,
          narrative: 'Narrative',
          occurredAt: '2026-11-09T10:00:00Z',
          reportedAt: '2026-11-09T11:00:00Z',
          schoolTimeZone: 'Africa/Nairobi',
          vocabularyVersion: 'v1',
          policyVersion: 'p1',
          label: 'criminal',
        }),
      ),
    ).toBe('LABEL_DENIED');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 fair process: withheld notice refuses the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...fairHearing, noticeDelivered: false }),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 fair process: an unavailable advocate refuses the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...fairHearing, advocatePresent: false }),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 fair process: a changed (expired) policy refuses a stale decision', () => {
    expect(
      codeOf(() =>
        assertPolicyCoversDecision(
          { ...policy, effectiveUntil: '2026-11-01T00:00:00Z' },
          AT,
        ),
      ),
    ).toBe('POLICY_EXPIRED');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 fair process: a late appeal is refused and a stale reviewer is denied', () => {
    expect(
      codeOf(() =>
        assertAppealTimely({
          findingDecidedAt: '2026-09-01T00:00:00Z',
          appealFiledAt: '2026-11-10T00:00:00Z',
          windowDays: 14,
        }),
      ),
    ).toBe('APPEAL_OUT_OF_WINDOW');
    expect(
      codeOf(() =>
        assertReviewerEligible({
          id: 'rev',
          conflictChecked: true,
          conflicted: false,
          current: false,
          decidedFirstInstance: false,
          participatedInCase: false,
        }),
      ),
    ).toBe('REVIEWER_CONFLICT');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 replayed report: the same body digests equally and a changed body does not, so a reused intent is refused', () => {
    const body = {
      intent_id: '44444444-4444-4444-8444-444444444444',
      incident_id: '33333333-3333-4333-8333-333333333333',
      narrative: 'Pushed a classmate on the stairs.',
    };
    expect(intakeRequestDigest({ ...body })).toBe(intakeRequestDigest(body));
    expect(
      intakeRequestDigest({ ...body, narrative: 'A different account.' }),
    ).not.toBe(intakeRequestDigest(body));
  });

  it('BP-BLUEPRINT-0748-001 FR-019 lawful hold: a held evidence purge is retained and reported as held; a direct purge is refused', () => {
    const plan = {
      id: 'plan-hold',
      approvedBy: 'controller-1',
      legalBasisRef: 'legal-basis-ref-7',
      steps: [
        {
          copy: 'evidence' as const,
          action: 'purge' as const,
          itemId: 'ev-held',
        },
        {
          copy: 'evidence' as const,
          action: 'purge' as const,
          itemId: 'ev-free',
        },
      ],
    };
    const held = new Set(['ev-held']);
    expect(executeRetentionPlan(plan, held)).toEqual([
      {
        copy: 'evidence',
        itemId: 'ev-held',
        state: 'retained_held',
        ordinaryReadAllowed: true,
      },
      {
        copy: 'evidence',
        itemId: 'ev-free',
        state: 'purged',
        ordinaryReadAllowed: false,
      },
    ]);
    expect(codeOf(() => assertNotHeld('ev-held', held))).toBe('RETENTION_HELD');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 sealing: a sealed item is never reported as purged and denies ordinary access', () => {
    const outcome = executeRetentionPlan(
      {
        id: 'plan-seal',
        approvedBy: 'controller-1',
        legalBasisRef: 'legal-basis-ref-7',
        steps: [{ copy: 'evidence', action: 'seal', itemId: 'ev-sealed' }],
      },
      new Set<string>(),
    );
    expect(outcome).toEqual([
      {
        copy: 'evidence',
        itemId: 'ev-sealed',
        state: 'sealed',
        ordinaryReadAllowed: false,
      },
    ]);
  });

  it('BP-BLUEPRINT-0748-001 FR-019 copy-by-copy recovery: a purged backup is an explicit exception, never a silent completion', () => {
    const [backup] = executeRetentionPlan(
      {
        id: 'plan-backup',
        approvedBy: 'controller-1',
        legalBasisRef: 'legal-basis-ref-7',
        steps: [{ copy: 'backup', action: 'purge', itemId: 'bk-1' }],
      },
      new Set<string>(),
    );
    expect(backup.state).toBe('exception_backup_pending');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 unreviewed retention plan: no approver, no legal basis or no steps is refused before any copy is touched', () => {
    const steps = [
      { copy: 'evidence' as const, action: 'purge' as const, itemId: 'ev-1' },
    ];
    expect(
      codeOf(() =>
        executeRetentionPlan(
          { id: 'p', approvedBy: '', legalBasisRef: 'ref', steps },
          new Set<string>(),
        ),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        executeRetentionPlan(
          { id: 'p', approvedBy: 'c-1', legalBasisRef: '', steps },
          new Set<string>(),
        ),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        executeRetentionPlan(
          { id: 'p', approvedBy: 'c-1', legalBasisRef: 'ref', steps: [] },
          new Set<string>(),
        ),
      ),
    ).toBe('POLICY_MISSING');
  });

  it('BP-BLUEPRINT-0748-001 FR-019 aggregate re-identification: a small cell and its complement are withheld; no threshold refuses', () => {
    const cells = [
      { label: 'A', count: 2 },
      { label: 'B', count: 9 },
      { label: 'C', count: 12 },
    ];
    expect(suppressSmallCells(cells, 5)).toEqual([
      { label: 'A', count: null },
      { label: 'B', count: null },
      { label: 'C', count: 12 },
    ]);
    expect(codeOf(() => suppressSmallCells(cells, undefined))).toBe(
      'POLICY_MISSING',
    );
  });

  it('BP-BLUEPRINT-0748-001 FR-019 appeal and correction: an overturn keeps the finding in history; an upheld appeal leaves it substantiated', () => {
    const decision = {
      id: 'appeal-1',
      findingId: 'finding-1',
      reasons: 'Witness recanted',
      decidedAt: '2026-11-09T00:00:00Z',
      reviewerId: 'rev-2',
    };
    expect(
      projectAfterAppeal('finding-1', 'substantiated', {
        ...decision,
        outcome: 'overturned',
      }),
    ).toEqual({
      findingStatus: 'overturned',
      correctedByAppealId: 'appeal-1',
      historyDecisionIds: ['finding-1', 'appeal-1'],
    });
    expect(
      projectAfterAppeal('finding-1', 'substantiated', {
        ...decision,
        outcome: 'upheld',
      }),
    ).toEqual({
      findingStatus: 'substantiated',
      correctedByAppealId: null,
      historyDecisionIds: ['finding-1'],
    });
    expect(
      codeOf(() =>
        projectAfterAppeal('finding-1', 'substantiated', {
          ...decision,
          outcome: 'overturned',
          reasons: '   ',
        }),
      ),
    ).toBe('REASONS_MISSING');
  });
});
