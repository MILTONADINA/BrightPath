import {
  assertExecutionAllowed,
  buildFineObligation,
  type ExecutionContext,
} from './conduct-outcome-execution.policy';
import { ConductGateError } from './conduct-errors';
import type { ConductPolicyVersion } from './conduct-policy-version.policy';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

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
  allowedOutcomeTypes: ['warning', 'supervised_plan'],
};

const validContext = (): ExecutionContext => ({
  finding: { id: 'f-1', status: 'substantiated' },
  outcome: {
    id: 'o-1',
    findingId: 'f-1',
    approverId: 'approver-1',
    executorId: 'executor-2',
    outcomeType: 'warning',
    reason: 'Proportionate response to a substantiated disruption.',
    localInterval: '2026-11-10/2026-11-20',
    conditions: null,
  },
  policy,
  executorHasPermission: true,
  stayActive: false,
  protectedRightsConflict: false,
});

/**
 * FR-012 / US-60.5 — execution applies only the exact approved outcome of a
 * current valid finding; missing permission, an active stay, an overturned
 * finding or a rights conflict denies before any effect.
 * FR-007 — counseling and money stay separate; a fine is exact decimal money.
 */
describe('FR-012 execution applies only the approved outcome of a valid finding', () => {
  it('allows execution of the exact approved outcome of a substantiated finding', () => {
    expect(() => assertExecutionAllowed(validContext())).not.toThrow();
  });

  it('denies without execution permission', () => {
    const ctx = { ...validContext(), executorHasPermission: false };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe(
      'EXECUTION_NOT_PERMITTED',
    );
  });

  it('denies while a stay is active', () => {
    const ctx = { ...validContext(), stayActive: true };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe('STAY_ACTIVE');
  });

  it('denies an overturned finding', () => {
    const base = validContext();
    const ctx = {
      ...base,
      finding: { id: 'f-1', status: 'overturned' as const },
    };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe(
      'FINDING_OVERTURNED',
    );
  });

  it('denies a protected-rights conflict', () => {
    const ctx = { ...validContext(), protectedRightsConflict: true };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe('RIGHTS_CONFLICT');
  });

  it('denies an outcome approved for a different finding', () => {
    const base = validContext();
    const ctx = { ...base, outcome: { ...base.outcome, findingId: 'f-other' } };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe(
      'OUTCOME_NOT_FOR_FINDING',
    );
  });
});

describe('US-60.5 counseling and money stay separate from the sanction', () => {
  it('refuses the approver as its own executor (separate authority)', () => {
    const base = validContext();
    const ctx = {
      ...base,
      outcome: { ...base.outcome, executorId: base.outcome.approverId },
    };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe(
      'SEPARATION_VIOLATION',
    );
  });

  it('refuses a fine stored on the sanction itself', () => {
    const base = validContext();
    const ctx = {
      ...base,
      outcome: { ...base.outcome, fine: 25.5 },
    };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe('MONEY_ON_SANCTION');
  });

  it('refuses counseling converted into a punitive outcome', () => {
    const base = validContext();
    const ctx = {
      ...base,
      outcome: { ...base.outcome, outcomeType: 'counseling' },
    };
    expect(codeOf(() => assertExecutionAllowed(ctx))).toBe(
      'OUTCOME_NOT_PERMITTED',
    );
  });

  it('stores a fine as exact decimal money on its own financial effect', () => {
    expect(
      buildFineObligation({
        amount: '1250.50',
        currency: 'KES',
        findingId: 'f-1',
        approvalId: 'o-1',
      }),
    ).toMatchObject({ amount: '1250.50', currency: 'KES' });
  });

  it.each(['12.345', '-5', '0', '0.0', '0.00', 'abc', '1e3'])(
    'refuses %s as a fine amount',
    (amount) => {
      expect(
        codeOf(() =>
          buildFineObligation({
            amount,
            currency: 'KES',
            findingId: 'f-1',
            approvalId: 'o-1',
          }),
        ),
      ).toBe('MONEY_NOT_DECIMAL');
    },
  );

  it.each(['0.01', '99999999.99'])(
    'preserves positive exact fine %s',
    (amount) => {
      expect(
        buildFineObligation({
          amount,
          currency: 'KES',
          findingId: 'f-1',
          approvalId: 'o-1',
        }).amount,
      ).toBe(amount);
    },
  );

  it('refuses a fine with no ISO currency', () => {
    expect(
      codeOf(() =>
        buildFineObligation({
          amount: '10.00',
          currency: 'kes',
          findingId: 'f-1',
          approvalId: 'o-1',
        }),
      ),
    ).toBe('MONEY_NOT_DECIMAL');
  });
});
