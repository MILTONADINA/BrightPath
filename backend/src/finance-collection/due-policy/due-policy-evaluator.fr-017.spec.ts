import {
  evaluateDuePolicy,
  missingDecisions,
  type FinanceDueEvaluationInput,
  type FinanceDuePolicyDecisions,
} from './finance-due-policy-evaluator';
import {
  ACTOR as PROVIDER_ACTOR,
  harness as providerHarness,
  intentDto,
  TENANT as PROVIDER_TENANT,
} from '../provider/provider.spec-harness';

/**
 * FR-017 / BP-FINANCE-DUE-POLICY-AC-001: with the due policy absent or
 * missing any of its grace, notice, fairness, partial-value, dispute or appeal
 * decisions, crossing a school-local due date creates no overdue label,
 * reminder, penalty or restriction; disputed, partial or indeterminate value
 * never triggers a consequence; nothing ever denies education or safeguarding.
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
    now: new Date('2026-11-10T12:00:00.000Z'),
    settlement: 'unsettled',
    appealOpen: false,
    ...overrides,
  };
}

function expectNoConsequence(result: ReturnType<typeof evaluateDuePolicy>) {
  expect(result.overdue_label).toBe(false);
  expect(result.reminder).toBe(false);
  expect(result.penalty).toBe(false);
  expect(result.restrictions).toEqual([]);
}

describe('FR-017 due policy never silently denies education', () => {
  it('creates no consequence when the policy is absent', () => {
    const result = evaluateDuePolicy(input({ policy: null }));
    expectNoConsequence(result);
    expect(result.reason).toBe('due_policy_absent');
  });

  it.each([
    'grace_days',
    'notice_days',
    'fairness_rule_ref',
    'partial_value_rule_ref',
    'dispute_rule_ref',
    'appeal_rule_ref',
  ] as const)('creates no consequence when %s is missing', (field) => {
    const policy = { ...complete, [field]: null };
    expect(missingDecisions(policy)).toHaveLength(1);
    const result = evaluateDuePolicy(input({ policy }));
    expectNoConsequence(result);
    expect(result.reason).toBe('due_policy_incomplete');
  });

  it.each(['partial', 'disputed', 'indeterminate'] as const)(
    'never triggers a consequence for %s value and keeps the case visible for review',
    (settlement) => {
      const result = evaluateDuePolicy(input({ settlement }));
      expectNoConsequence(result);
      expect(result.needs_review).toBe(true);
    },
  );

  it('evaluates the due date on the school-local calendar across the midnight boundary', () => {
    // 2026-11-04 21:30 UTC is already 2026-11-05 00:30 in Nairobi (UTC+3).
    const justAfter = new Date('2026-11-04T21:30:00.000Z');
    const justBefore = new Date('2026-11-04T20:30:00.000Z');
    const after = evaluateDuePolicy(input({ now: justAfter }));
    const before = evaluateDuePolicy(input({ now: justBefore }));
    expect(after.school_local_date).toBe('2026-11-05');
    expect(after.overdue_label).toBe(true);
    expect(before.school_local_date).toBe('2026-11-04');
    expectNoConsequence(before);
  });

  it('crossing the school-local due date with no policy still creates nothing', () => {
    const result = evaluateDuePolicy(
      input({ policy: null, now: new Date('2026-11-04T21:30:00.000Z') }),
    );
    expectNoConsequence(result);
  });

  it('respects grace: no label on or before due date plus grace', () => {
    const result = evaluateDuePolicy(
      input({ now: new Date('2026-11-04T08:00:00.000Z') }),
    );
    expectNoConsequence(result);
    expect(result.reason).toBe('not_past_grace');
  });

  it('permits only the consequences the policy allows, never a penalty or restriction', () => {
    const labelOnly = evaluateDuePolicy(
      input({
        policy: { ...complete, allowed_consequences: ['overdue_label'] },
      }),
    );
    expect(labelOnly.overdue_label).toBe(true);
    expect(labelOnly.reminder).toBe(false);
    expect(labelOnly.penalty).toBe(false);
    expect(labelOnly.restrictions).toEqual([]);
  });

  it('suppresses reminders while an appeal is open or the appeal state is unknown', () => {
    expect(evaluateDuePolicy(input({ appealOpen: true })).reminder).toBe(false);
    expect(evaluateDuePolicy(input({ appealOpen: null })).reminder).toBe(false);
    expect(evaluateDuePolicy(input({ appealOpen: false })).reminder).toBe(true);
  });

  it('creates nothing when the school timezone is unresolved', () => {
    expectNoConsequence(evaluateDuePolicy(input({ timezone: null })));
    expectNoConsequence(evaluateDuePolicy(input({ timezone: 'Not/AZone' })));
  });

  it('creates nothing for a settled obligation', () => {
    expectNoConsequence(evaluateDuePolicy(input({ settlement: 'settled' })));
  });
});

describe('BP-FINANCE-DUE-POLICY-001 BP-PAYMENT-ACCESSIBLE-UX-001 US-19.10 overdue policy and payment UX never deny education or score hardship', () => {
  it('BP-FINANCE-DUE-POLICY-001 BP-PAYMENT-ACCESSIBLE-UX-001 US-19.10 across the school timezone boundary disputed or indeterminate value earns no label or reminder, a timed-out payment shows the exact fee as indeterminate, and the same case then ages out only when plainly unsettled', async () => {
    const afterMidnightLocal = new Date('2026-11-04T21:30:00.000Z'); // 2026-11-05 in Nairobi
    for (const settlement of ['disputed', 'indeterminate'] as const) {
      const out = evaluateDuePolicy(
        input({ settlement, now: afterMidnightLocal }),
      );
      expectNoConsequence(out);
      expect(out.needs_review).toBe(true);
      expect(out.school_local_date).toBe('2026-11-05');
    }
    // The shared-device payer whose payment timed out sees the exact fee and currency, never failed or settled.
    const h = providerHarness({
      script: () => Promise.reject(new Error('gateway timeout')),
    });
    const res = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      PROVIDER_ACTOR,
      'key-us-19-10',
      intentDto(),
    );
    expect(res).toMatchObject({
      state: 'indeterminate',
      reserved_amount: '1500.00',
      currency: 'KES',
    });
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    // Prior payment timing never restricts the learner or adds a penalty.
    const unsettled = evaluateDuePolicy(
      input({ settlement: 'unsettled', now: afterMidnightLocal }),
    );
    expect(unsettled.overdue_label).toBe(true);
    expect(unsettled.penalty).toBe(false);
    expect(unsettled.restrictions).toEqual([]);
  });
});
