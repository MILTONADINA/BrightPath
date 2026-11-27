import {
  assertPolicyCoversDecision,
  selectCompetentPolicy,
  type ConductPolicyVersion,
} from './conduct-policy-version.policy';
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

const complete: ConductPolicyVersion = {
  id: 'policy-7',
  jurisdiction: 'KE',
  schoolAuthorityId: 'authority-1',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveUntil: null,
  approvedAt: '2025-12-01T00:00:00Z',
  violationVocabulary: ['disruption', 'violence'],
  proofStandard: 'balance_of_probabilities',
  decisionAuthority: 'hearing_panel',
  outcomeRule: 'proportionate_list_v2',
  durationRule: 'max_30_school_days',
  repeatTreatment: 'escalate_within_list',
  academicIntegrityTreatment: 'separate_review',
  restorativeOptionAvailable: true,
  appealWindowDays: 14,
  allowedOutcomeTypes: ['warning', 'supervised_plan'],
};

const at = new Date('2026-11-10T00:00:00Z');

/**
 * FR-015 — conduct policy is versioned; a decision denies when the exact
 * version is missing or expired, and names the missing element.
 * US-60.7 — expired or incomplete policy refuses only the dependent decision.
 */
describe('FR-015 versioned conduct policy denial', () => {
  it('selects the approved effective version for jurisdiction and authority', () => {
    const older = {
      ...complete,
      id: 'policy-6',
      effectiveFrom: '2025-01-01T00:00:00Z',
    };
    expect(
      selectCompetentPolicy([older, complete], 'KE', 'authority-1', at).id,
    ).toBe('policy-7');
  });

  it('denies when no approved policy applies, rather than inventing one', () => {
    expect(
      codeOf(() => selectCompetentPolicy([complete], 'NG', 'authority-1', at)),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        selectCompetentPolicy(
          [{ ...complete, approvedAt: null }],
          'KE',
          'authority-1',
          at,
        ),
      ),
    ).toBe('POLICY_MISSING');
  });

  it('denies an outcome that relies on an expired policy', () => {
    const expired = { ...complete, effectiveUntil: '2026-06-30T00:00:00Z' };
    expect(codeOf(() => assertPolicyCoversDecision(expired, at))).toBe(
      'POLICY_EXPIRED',
    );
  });

  it('names the missing proof standard and refuses only that decision', () => {
    const noProof = { ...complete, proofStandard: null };
    expect(codeOf(() => assertPolicyCoversDecision(noProof, at))).toBe(
      'POLICY_MISSING',
    );
    expect(() => {
      try {
        assertPolicyCoversDecision(noProof, at);
      } catch (error) {
        expect((error as Error).message).toContain('proofStandard');
        throw error;
      }
    }).toThrow(ConductGateError);
    // The complete policy is unaffected: only the dependent decision refused.
    expect(assertPolicyCoversDecision(complete, at)).toBe(complete);
  });

  it('refuses a missing appeal window and a missing restorative decision', () => {
    expect(
      codeOf(() =>
        assertPolicyCoversDecision({ ...complete, appealWindowDays: null }, at),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() =>
        assertPolicyCoversDecision(
          { ...complete, restorativeOptionAvailable: null },
          at,
        ),
      ),
    ).toBe('POLICY_MISSING');
  });
});

describe('US-60.7 expired or incomplete policy refuses only the dependent decision', () => {
  it('applies no example or automatic sanction when the policy is incomplete', () => {
    const incomplete = { ...complete, durationRule: '', outcomeRule: '' };
    const result = codeOf(() => assertPolicyCoversDecision(incomplete, at));
    expect(result).toBe('POLICY_MISSING');
  });
});
