import { ValidateBy } from 'class-validator';

/**
 * The names the rule parsers read, with the engagement model's own text. What
 * each kind needs is still decided by its parser; this refuses the shape no
 * parser reads, at the boundary.
 */
const RULE_VALUE_NAMES = new Set([
  'requires_attendance',
  'attended_statuses',
  'audiences',
  'channels',
  'authenticated_channels',
  'wording_keys',
  'locales',
  'reason_categories',
  'denominator_effects',
  'minimum_evidence_required',
  'purpose',
  'minimum_cohort',
  'purpose_withdrawn',
  'bias_evidence_valid',
  'interpretation',
  'minimum_evidence_items',
  'max_validity_days',
]);

const scalar = (value: unknown) =>
  ['boolean', 'number', 'string'].includes(typeof value);

function isRuleValues(rule: unknown): boolean {
  return (
    typeof rule === 'object' &&
    rule !== null &&
    Object.entries(rule).every(
      ([name, value]) =>
        RULE_VALUE_NAMES.has(name) &&
        (scalar(value) ||
          (Array.isArray(value) &&
            value.every((item) => typeof item === 'string'))),
    )
  );
}

export function IsRuleValues(): PropertyDecorator {
  return ValidateBy({
    name: 'isRuleValues',
    validator: {
      validate: isRuleValues,
      defaultMessage: () =>
        'rule holds only the named values of a rule, each a scalar or a list of strings',
    },
  });
}
