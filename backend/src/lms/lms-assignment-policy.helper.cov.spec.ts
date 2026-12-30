import { Prisma } from '@prisma/client';
import { evaluateLmsPolicyInputs } from './lms-assignment-policy.helper';

const rules = {
  accommodation_rule_ref: 'acc',
  extension_rule_ref: 'ext',
  lateness_rule_ref: 'late',
  correction_rule_ref: 'corr',
  appeal_rule_ref: 'appeal',
};

describe('evaluateLmsPolicyInputs', () => {
  const ctx = {
    timezone: 'Africa/Nairobi',
    filesEnabled: false,
    component: { unit: 'percent', weight: new Prisma.Decimal('10') },
  };

  it('lists every missing input instead of stopping at the first', () => {
    const result = evaluateLmsPolicyInputs({}, ctx);
    const fields = result.failing.map((f) => f.input);
    expect(result.resolved).toBeNull();
    expect(fields).toEqual(
      expect.arrayContaining([
        'score_precision',
        'max_score',
        'score_unit',
        'due_local',
        'submission_format',
        'attempts_allowed',
      ]),
    );
  });

  it('rejects a unit that disagrees with the plan component and a non-positive score', () => {
    const result = evaluateLmsPolicyInputs(
      {
        score_precision: 0,
        max_score: '0',
        score_unit: 'points',
        due_local: 'not-a-date',
        attempts_allowed: 0,
        ...rules,
      },
      ctx,
    );
    expect(result.failing.map((f) => f.reason)).toEqual(
      expect.arrayContaining([
        'not_positive',
        'unit_mismatch_with_plan_component',
      ]),
    );
  });

  it('rejects weight without a component and an unapproved file format', () => {
    const weighted = evaluateLmsPolicyInputs(
      { component_weight: '10', score_precision: 2 },
      { ...ctx, component: null },
    );
    expect(
      weighted.failing.some((f) => f.reason === 'required_with_weight'),
    ).toBe(true);
    const files = evaluateLmsPolicyInputs(
      {
        submission_format: 'file_upload',
        text_max_chars: 10,
        file_policy: { transfer_mode: 'link' },
        score_precision: 2,
      },
      ctx,
    );
    expect(files.failing.map((f) => f.reason)).toEqual(
      expect.arrayContaining(['file_format_disabled', 'wrong_for_format']),
    );
  });

  it('resolves a text policy and drops file policy on a text format', () => {
    const result = evaluateLmsPolicyInputs(
      {
        max_score: '10.5',
        score_unit: 'percent',
        score_precision: 2,
        due_local: '2026-03-02T09:00',
        attempts_allowed: 1,
        submission_format: 'text_entry',
        text_max_chars: 100,
        component_ref: 'comp-1',
        ...rules,
      },
      ctx,
    );
    expect(result.failing).toEqual([]);
    expect(result.resolved?.score_unit).toBe('percent');
    expect(result.resolved?.file_policy).toBeNull();
    expect(result.resolved?.text_max_chars).toBe(100);
  });
});
