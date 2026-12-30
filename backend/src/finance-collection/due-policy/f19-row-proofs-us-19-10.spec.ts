import {
  evaluateDuePolicy,
  schoolLocalDate,
  type FinanceDueEvaluationInput,
  type FinanceDuePolicyDecisions,
} from '../due-policy/finance-due-policy-evaluator';
import {
  ACTOR,
  harness,
  intentDto,
  TENANT,
} from '../provider/provider.spec-harness';

/**
 * Feature 19 row proof, US-19.10 (BP-FINANCE-DUE-POLICY-001,
 * BP-PAYMENT-ACCESSIBLE-UX-001): an absent or incomplete due policy, an
 * unresolved school timezone, or a disputed/partial/indeterminate value never
 * yields an overdue label, reminder, penalty or restriction, and a policy
 * that tries to allow a penalty still cannot emit one — penalties and every
 * education/safeguarding restriction are structural fals constants in the
 * evaluator, and the case stays visible for authorized review. Across the
 * school-local midnight boundary the date is computed in the school timezone.
 * A timed-out provider initiation reports the exact fee and currency as
 * reconciliation-pending (indeterminate), never failed or settled.
 */
const complete: FinanceDuePolicyDecisions = {
  grace_days: 3,
  notice_days: 7,
  fairness_rule_ref: 'school-fairness-v1',
  partial_value_rule_ref: 'school-partial-v1',
  dispute_rule_ref: 'school-dispute-v1',
  appeal_rule_ref: 'school-appeal-v1',
  allowed_consequences: ['overdue_label', 'reminder'],
};

function input(
  overrides: Partial<FinanceDueEvaluationInput> = {},
): FinanceDueEvaluationInput {
  return {
    policy: complete,
    dueDate: '2026-11-01',
    timezone: 'Africa/Nairobi',
    now: new Date('2026-11-20T12:00:00.000Z'),
    settlement: 'unsettled',
    appealOpen: false,
    ...overrides,
  };
}

describe('US-19.10 BP-FINANCE-DUE-POLICY-001 overdue policy never denies education or scores hardship', () => {
  it('US-19.10 BP-FINANCE-DUE-POLICY-001 a policy that nominally allows penalties and restrictions still yields neither; only an approved label survives', () => {
    const hostile = evaluateDuePolicy(
      input({
        policy: {
          ...complete,
          allowed_consequences: [
            'penalty',
            'meal_restriction',
            'document_block',
            'progression_denial',
            'overdue_label',
          ],
        },
      }),
    );
    expect(hostile.penalty).toBe(false);
    expect(hostile.restrictions).toEqual([]);
    expect(hostile.overdue_label).toBe(true);
    expect(hostile.reminder).toBe(false);
  });

  it('US-19.10 BP-FINANCE-DUE-POLICY-001 with no approved policy, crossing the school-local due date creates no consequence', () => {
    const past = evaluateDuePolicy(input({ policy: null }));
    expect(past.reason).toBe('due_policy_absent');
    expect(past.overdue_label).toBe(false);
    expect(past.reminder).toBe(false);
    expect(past.penalty).toBe(false);
    expect(past.restrictions).toEqual([]);
  });

  it('US-19.10 BP-FINANCE-DUE-POLICY-001 a missing grace, notice, fairness, partial, dispute or appeal decision keeps every consequence off', () => {
    for (const field of [
      'grace_days',
      'notice_days',
      'fairness_rule_ref',
      'partial_value_rule_ref',
      'dispute_rule_ref',
      'appeal_rule_ref',
    ] as const) {
      const policy = { ...complete, [field]: null };
      const out = evaluateDuePolicy(input({ policy }));
      expect(out.reason).toBe('due_policy_incomplete');
      expect(out.overdue_label).toBe(false);
      expect(out.penalty).toBe(false);
      expect(out.restrictions).toEqual([]);
    }
  });

  it('US-19.10 BP-FINANCE-DUE-POLICY-001 disputed, partial or indeterminate value creates no consequence and stays visible for review', () => {
    for (const settlement of [
      'disputed',
      'partial',
      'indeterminate',
    ] as const) {
      const out = evaluateDuePolicy(input({ settlement }));
      expect(out.overdue_label).toBe(false);
      expect(out.penalty).toBe(false);
      expect(out.restrictions).toEqual([]);
      expect(out.needs_review).toBe(true);
    }
  });

  it('US-19.10 BP-FINANCE-DUE-POLICY-001 an unresolved school timezone is never treated as overdue', () => {
    expect(schoolLocalDate('Not/AZone', new Date())).toBeNull();
    const out = evaluateDuePolicy(input({ timezone: 'Not/AZone' }));
    expect(out.reason).toBe('timezone_unresolved');
    expect(out.overdue_label).toBe(false);
  });

  it('US-19.10 BP-FINANCE-DUE-POLICY-001 the due boundary is the school-local calendar date, not UTC midnight', () => {
    // Africa/Nairobi is UTC+3: 2026-11-04 20:30Z is 23:30 local on the 4th,
    // while 21:30Z is already 00:30 local on the 5th. Only the local date
    // past due+grace decides the label, never UTC midnight.
    const after = evaluateDuePolicy(
      input({
        dueDate: '2026-11-04',
        now: new Date('2026-11-04T21:30:00.000Z'),
        policy: { ...complete, grace_days: 0 },
      }),
    );
    expect(after.school_local_date).toBe('2026-11-05');
    expect(after.overdue_label).toBe(true);
    const earlier = evaluateDuePolicy(
      input({
        dueDate: '2026-11-04',
        now: new Date('2026-11-04T20:30:00.000Z'),
        policy: { ...complete, grace_days: 0 },
      }),
    );
    expect(earlier.school_local_date).toBe('2026-11-04');
    expect(earlier.overdue_label).toBe(false);
  });
});

describe('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 payment outcomes stay honest', () => {
  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 a timed-out initiation reports reconciliation-pending with the exact fee and currency, never failed or settled', async () => {
    const h = harness({
      script: () => Promise.reject(new Error('gateway timeout')),
    });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-us1910-timeout',
      intentDto(),
    );
    expect(res).toMatchObject({
      state: 'indeterminate',
      reserved_amount: '1500.00',
      currency: 'KES',
    });
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 the timed-out intent wire gives the payer views an exact decimal string and currency and no hardship, timing or restriction field', async () => {
    const h = harness({
      script: () => Promise.reject(new Error('gateway timeout')),
    });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-us1910-wire',
      intentDto(),
    );
    // The portal PayerPaymentFlow and the native PayerPaymentScreen read
    // exactly these fields; their tests prove the localised exact display,
    // the pending wording and the shared-device clearing.
    expect(typeof res.reserved_amount).toBe('string');
    expect(res.reserved_amount).toBe('1500.00');
    expect(res.currency).toBe('KES');
    expect(res.state).toBe('indeterminate');
    const names = Object.keys(res).join(' ');
    expect(names).not.toMatch(
      /score|hardship|restrict|overdue|late|risk|history|penalt|block/i,
    );
  });
});
