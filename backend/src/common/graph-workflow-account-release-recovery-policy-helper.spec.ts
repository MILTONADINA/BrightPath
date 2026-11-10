import {
  cancellationConsequences,
  canReconcileIntent,
  evaluatePastDueEntry,
  evaluatePastDueExit,
  evaluateReactivationEligibility,
  evaluateRenewalRequest,
  isRetainedDuringRestriction,
  semanticDigest,
  termActivatesOnReconcile,
  validateCancellationEffectiveAt,
  type PastDueEntryInput,
  type PolicySnapshot,
} from './graph-workflow-account-release-recovery-policy-helper';

const policy: PolicySnapshot = {
  id: 'p1',
  policy_version: 1,
  grace_period_hours: 72,
  skew_tolerance_seconds: 120,
  outage_rule: 'retain_access',
  allows_immediate_cancel: false,
  minimum_rights: [],
};
const periodEnd = new Date('2027-01-31T00:00:00Z');
const afterGrace = new Date('2027-02-04T00:00:00Z');

function entry(over: Partial<PastDueEntryInput> = {}): PastDueEntryInput {
  return {
    status: 'active',
    policy,
    dbNow: afterGrace,
    periodEnd,
    intents: [
      { status: 'failed', amount: '100', currency: 'KES', method: 'manual' },
    ],
    providerHealth: 'healthy',
    nonCollectionEvidenceRef: 'ev-1',
    ...over,
  };
}

describe('feature 93 policy helper', () => {
  describe('FR-009 / US-93.5 past-due entry', () => {
    it('FR-009 enters only with policy, evidence and elapsed grace', () => {
      expect(evaluatePastDueEntry(entry())).toEqual({
        allowed: true,
        refusals: [],
      });
    });
    it('FR-009 no policy version means no past-due', () => {
      const r = evaluatePastDueEntry(entry({ policy: null }));
      expect(r.allowed).toBe(false);
      expect(r.refusals).toContain('POLICY_ABSENT');
    });
    it('FR-009 elapsed time alone never enters past-due', () => {
      const r = evaluatePastDueEntry(entry({ nonCollectionEvidenceRef: null }));
      expect(r.refusals).toEqual(['EVIDENCE_REQUIRED']);
    });
    it('FR-009 skew tolerance holds the boundary', () => {
      const edge = new Date(periodEnd.getTime() + 72 * 3_600_000 + 60_000);
      expect(evaluatePastDueEntry(entry({ dbNow: edge })).refusals).toContain(
        'WITHIN_GRACE',
      );
    });
    it('US-93.5 ambiguous payment during outage with skew enters nothing', () => {
      const r = evaluatePastDueEntry(
        entry({
          dbNow: new Date(periodEnd.getTime() + 1000),
          intents: [
            {
              status: 'indeterminate',
              amount: '100',
              currency: 'KES',
              method: 'provider',
            },
          ],
          providerHealth: 'unknown',
        }),
      );
      expect(r.allowed).toBe(false);
      expect(r.refusals).toEqual(
        expect.arrayContaining([
          'WITHIN_GRACE',
          'PAYMENT_INDETERMINATE',
          'PROVIDER_OUTAGE',
        ]),
      );
    });
    it('FR-009 a disputed or pending payment refuses', () => {
      const r = evaluatePastDueEntry(
        entry({
          intents: [
            {
              status: 'pending',
              amount: '1',
              currency: 'KES',
              method: 'manual',
            },
            {
              status: 'failed',
              amount: '1',
              currency: 'KES',
              disputed: true,
              method: 'manual',
            },
          ],
        }),
      );
      expect(r.refusals).toEqual(
        expect.arrayContaining(['PAYMENT_PENDING', 'DISPUTE_OPEN']),
      );
    });
    it('FR-009 exit never fabricates settlement', () => {
      expect(
        evaluatePastDueExit({
          status: 'past_due',
          intents: [{ status: 'indeterminate', amount: '1', currency: 'KES' }],
          settlementEvidenceRef: 'ev',
        }).refusals,
      ).toEqual(['PAYMENT_INDETERMINATE', 'SETTLEMENT_NOT_RECORDED']);
      expect(
        evaluatePastDueExit({
          status: 'past_due',
          intents: [{ status: 'settled', amount: '1', currency: 'KES' }],
          settlementEvidenceRef: 'ev',
        }).allowed,
      ).toBe(true);
    });
  });

  describe('FR-010 minimum rights', () => {
    it('FR-010 recovery, dispute, own-records read and data return are retained', () => {
      for (const op of [
        'auth.recovery',
        'saas.billing.dispute',
        'tenant.records.read_own',
        'tenant.data_return.request',
      ]) {
        expect(isRetainedDuringRestriction(op, null)).toBe(true);
      }
      expect(isRetainedDuringRestriction('attendance.mark', null)).toBe(false);
      expect(
        isRetainedDuringRestriction('x.extra', { minimum_rights: ['x.extra'] }),
      ).toBe(true);
    });
  });

  describe('FR-011 cancellation timing and money', () => {
    const now = new Date('2027-01-10T00:00:00Z');
    it('FR-011 effective time in the past is refused', () => {
      expect(
        validateCancellationEffectiveAt(
          new Date('2027-01-09T00:00:00Z'),
          now,
          policy,
        ),
      ).toBe('EFFECTIVE_IN_PAST');
    });
    it('FR-011 immediate stop needs policy permission', () => {
      expect(validateCancellationEffectiveAt(now, now, policy)).toBe(
        'IMMEDIATE_NOT_PERMITTED',
      );
      expect(
        validateCancellationEffectiveAt(now, now, {
          ...policy,
          allows_immediate_cancel: true,
        }),
      ).toBeNull();
      expect(
        validateCancellationEffectiveAt(
          new Date('2027-01-31T00:00:00Z'),
          now,
          null,
        ),
      ).toBeNull();
    });
    it('FR-011 consequences are exact per currency and refund nothing', () => {
      const c = cancellationConsequences([
        { status: 'settled', amount: '0.10', currency: 'KES' },
        { status: 'settled', amount: '0.20', currency: 'KES' },
        { status: 'pending', amount: '1500.000001', currency: 'KES' },
        { status: 'indeterminate', amount: '5', currency: 'USD' },
      ]);
      expect(c).toEqual([
        {
          currency: 'KES',
          settled: '0.300000',
          outstanding: '1500.000001',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
        {
          currency: 'USD',
          settled: '0.000000',
          outstanding: '5.000000',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
      ]);
    });
  });

  describe('FR-007 / FR-008 renewal', () => {
    const base = {
      status: 'active',
      cancelAtPeriodEnd: false,
      previousEnd: periodEnd,
      startsAt: periodEnd,
      endsAt: new Date('2027-02-28T00:00:00Z'),
      amount: '1500.00',
    };
    it('FR-007 accepts an explicit contiguous term', () => {
      expect(evaluateRenewalRequest(base)).toEqual([]);
    });
    it('FR-007 refuses a non-contiguous term', () => {
      expect(
        evaluateRenewalRequest({ ...base, startsAt: afterGrace }),
      ).toContain('TERM_NOT_CONTIGUOUS');
    });
    it('FR-007 refuses a cancelled subscription and a bad amount', () => {
      expect(
        evaluateRenewalRequest({
          ...base,
          cancelAtPeriodEnd: true,
          amount: '-1',
        }),
      ).toEqual(
        expect.arrayContaining(['STATE_NOT_RENEWABLE', 'AMOUNT_INVALID']),
      );
    });
    it('FR-008 provider acceptance alone never renews', () => {
      expect(termActivatesOnReconcile('pending', 'ev')).toBe(false);
      expect(termActivatesOnReconcile('settled', null)).toBe(false);
      expect(termActivatesOnReconcile('settled', 'ev')).toBe(true);
    });
    it('FR-012 intent edges: terminal outcomes are final', () => {
      expect(canReconcileIntent('pending', 'indeterminate')).toBe(true);
      expect(canReconcileIntent('indeterminate', 'settled')).toBe(true);
      expect(canReconcileIntent('settled', 'failed')).toBe(false);
      expect(canReconcileIntent('failed', 'settled')).toBe(false);
    });
  });

  describe('FR-013 reactivation eligibility', () => {
    it('FR-013 itemized blockers', () => {
      expect(
        evaluateReactivationEligibility({
          priorProfileCurrent: false,
          indeterminateEffects: 1,
          evidenceExpiresAt: new Date('2026-01-01T00:00:00Z'),
          dbNow: now(),
          usage: { students: 501, staff: 1, storageBytes: 0 },
          limits: { students: 500, staff: null, storageBytes: null },
          artifactsCompatible: false,
        }),
      ).toEqual([
        'PROFILE_STALE',
        'INDETERMINATE_EFFECT',
        'EVIDENCE_EXPIRED',
        'QUOTA_EXCEEDED',
        'ARTIFACT_INCOMPATIBLE',
      ]);
    });
    it('FR-013 an eligible tenant has no blockers', () => {
      expect(
        evaluateReactivationEligibility({
          priorProfileCurrent: true,
          indeterminateEffects: 0,
          evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
          dbNow: now(),
          usage: { students: 10, staff: 1, storageBytes: 0 },
          limits: { students: 500, staff: null, storageBytes: null },
          artifactsCompatible: true,
        }),
      ).toEqual([]);
    });
  });

  it('semantic digest ignores key order', () => {
    expect(semanticDigest({ a: 1, b: 'x' })).toBe(
      semanticDigest({ b: 'x', a: 1 }),
    );
    expect(semanticDigest({ a: 1 })).not.toBe(semanticDigest({ a: 2 }));
  });
});

function now(): Date {
  return new Date('2027-03-01T00:00:00Z');
}
