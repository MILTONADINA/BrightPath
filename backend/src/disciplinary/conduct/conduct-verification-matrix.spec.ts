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
 * Offline drafting and device loss are NOT covered here (see open_questions).
 */
describe('FR-019 due-process verification matrix', () => {
  it('access and conflict: out-of-purpose and cross-school reads are denied', () => {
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

  it('access and conflict: a conflicted panel denies the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...fairHearing,
          panel: [{ memberId: 'p1', conflicted: true, current: true }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
  });

  it('access and conflict: evidence tamper is detected and disclosure refused', () => {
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
  });

  it('intake and protection: a withdrawn allegation yields no guilt', () => {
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

  it('intake and protection: emergency authority misuse is caught by expiry and review', () => {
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

  it('intake and protection: an unsupported criminal label is refused at intake', () => {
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

  it('fair process: withheld notice refuses the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...fairHearing, noticeDelivered: false }),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('fair process: an unavailable advocate refuses the finding', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...fairHearing, advocatePresent: false }),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('fair process: a changed (expired) policy refuses a stale decision', () => {
    expect(
      codeOf(() =>
        assertPolicyCoversDecision(
          { ...policy, effectiveUntil: '2026-11-01T00:00:00Z' },
          AT,
        ),
      ),
    ).toBe('POLICY_EXPIRED');
  });

  it('fair process: a late appeal is refused and a stale reviewer is denied', () => {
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
});
