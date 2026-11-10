import {
  assertFairProcessForFinding,
  decideAllegations,
  type HearingFinalizeInput,
} from './conduct-hearing-finding.policy';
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

const evidencedHearing: HearingFinalizeInput = {
  noticeDelivered: true,
  accessibleNotice: true,
  responseOpportunityGiven: true,
  accommodationRequired: true,
  accommodationProvided: true,
  advocatePresent: true,
  approvedExceptionId: null,
  panel: [
    { memberId: 'p1', conflicted: false, current: true },
    { memberId: 'p2', conflicted: false, current: true },
  ],
  proofStandard: 'balance_of_probabilities',
  allegations: [
    {
      allegationId: 'a-1',
      decision: 'substantiated',
      reasons: 'Two independent witnesses are consistent on the event.',
      proofStandardMet: true,
      dissent: 'Member p2 dissents on the sanction only.',
    },
    {
      allegationId: 'a-2',
      decision: 'not_substantiated',
      reasons: 'The record does not reach the proof standard.',
      proofStandardMet: false,
    },
  ],
};

/**
 * FR-010 — a finding is refused until accessible notice, a response opportunity
 * and an authorized advocate are evidenced, or an approved exception is recorded.
 * US-60.4 — a hearing is refused for a conflicted panel, a missing accommodation
 * or an absent learner; absence is never inferred as waiver.
 */
describe('FR-010 fair process before a finding', () => {
  it('refuses a finding without accessible notice', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...evidencedHearing, accessibleNotice: false }),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('refuses a finding without a response opportunity', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          responseOpportunityGiven: false,
        }),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('refuses a finding when the advocate is unavailable and no exception exists', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...evidencedHearing, advocatePresent: false }),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('allows the unavailable-advocate case only through an approved exception', () => {
    expect(() =>
      assertFairProcessForFinding({
        ...evidencedHearing,
        advocatePresent: false,
        noticeDelivered: false,
        approvedExceptionId: 'exc-9',
      }),
    ).not.toThrow();
  });
});

describe('US-60.4 hearing cannot be finalized by inferring waiver', () => {
  it('refuses a conflicted panel', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          panel: [{ memberId: 'p1', conflicted: true, current: true }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
  });

  it('refuses a stale (not current) panel member', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          panel: [{ memberId: 'p1', conflicted: false, current: false }],
        }),
      ),
    ).toBe('PANEL_CONFLICT');
  });

  it('refuses a missing required accommodation rather than reading it as waiver', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          accommodationProvided: false,
        }),
      ),
    ).toBe('ACCOMMODATION_MISSING');
  });

  it('keeps the learner absent without an advocate refused, not waived', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          noticeDelivered: true,
          advocatePresent: false,
          approvedExceptionId: null,
        }),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
  });
});

/**
 * FR-011 — a reasoned decision per allegation under the proof standard, with
 * dissent kept; an unsupported allegation or dismissal cannot yield guilt.
 */
describe('FR-011 reasoned per-allegation decisions', () => {
  it('issues a reasoned decision per allegation and keeps dissent', () => {
    const findings = decideAllegations(evidencedHearing);

    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({
      allegationId: 'a-1',
      decision: 'substantiated',
      guiltFound: true,
      dissent: 'Member p2 dissents on the sanction only.',
    });
    expect(findings[1]).toMatchObject({
      allegationId: 'a-2',
      decision: 'not_substantiated',
      guiltFound: false,
      dissent: null,
    });
  });

  it('refuses a substantiated decision when the proof standard is not met', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          allegations: [
            { ...evidencedHearing.allegations[0], proofStandardMet: false },
          ],
        }),
      ),
    ).toBe('PROOF_NOT_MET');
  });

  it('refuses a decision with no reasons', () => {
    expect(
      codeOf(() =>
        decideAllegations({
          ...evidencedHearing,
          allegations: [{ ...evidencedHearing.allegations[0], reasons: '  ' }],
        }),
      ),
    ).toBe('REASONS_MISSING');
  });

  it('refuses to decide when no proof standard is approved', () => {
    expect(
      codeOf(() =>
        decideAllegations({ ...evidencedHearing, proofStandard: null }),
      ),
    ).toBe('POLICY_MISSING');
  });

  it('a dismissed allegation yields no guilt', () => {
    const [dismissed] = decideAllegations({
      ...evidencedHearing,
      allegations: [
        {
          allegationId: 'a-3',
          decision: 'dismissed',
          reasons: 'Withdrawn by the reporter after review.',
          proofStandardMet: false,
        },
      ],
    });
    expect(dismissed.guiltFound).toBe(false);
  });
});
