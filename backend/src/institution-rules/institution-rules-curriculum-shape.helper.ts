import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CURRICULUM_ELEMENTS,
  CurriculumRule,
  decimalOf,
  DURATION_UNITS,
  GradeBand,
  ruleInvalid,
} from './institution-rules-shapes.helper';

/**
 * Feature 62 FR-008: a curriculum rule version must state all five elements
 * (duration, credit, grading, practical, attachment) itself. An absent element
 * is never filled from an example or a code default: it is refused with
 * 422 INSTITUTION.RULE.INCOMPLETE naming exactly what is missing.
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const text = (value: unknown): boolean =>
  typeof value === 'string' && value.trim() !== '';

const positiveInt = (value: unknown): boolean =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

/** The element paths a submitted curriculum rule leaves unstated. */
export function missingCurriculumElements(
  input: Record<string, unknown>,
): string[] {
  const missing: string[] = [];
  for (const element of CURRICULUM_ELEMENTS) {
    if (!isRecord(input[element])) missing.push(element);
  }
  const duration = input.duration;
  if (isRecord(duration)) {
    if (!text(duration.value)) missing.push('duration.value');
    if (!text(duration.unit)) missing.push('duration.unit');
  }
  const credit = input.credit;
  if (isRecord(credit)) {
    if (!text(credit.system)) missing.push('credit.system');
    if (!text(credit.total_required)) missing.push('credit.total_required');
    if (!text(credit.unit_label)) missing.push('credit.unit_label');
  }
  const grading = input.grading;
  if (isRecord(grading)) {
    if (!text(grading.scale_name)) missing.push('grading.scale_name');
    if (!Array.isArray(grading.bands) || grading.bands.length === 0) {
      missing.push('grading.bands');
    }
  }
  const practical = input.practical;
  if (isRecord(practical)) {
    if (typeof practical.required !== 'boolean')
      missing.push('practical.required');
    else if (practical.required && !positiveInt(practical.minimum_hours)) {
      missing.push('practical.minimum_hours');
    }
  }
  const attachment = input.attachment;
  if (isRecord(attachment)) {
    if (typeof attachment.required !== 'boolean')
      missing.push('attachment.required');
    else if (attachment.required && !positiveInt(attachment.minimum_weeks)) {
      missing.push('attachment.minimum_weeks');
    }
  }
  return missing;
}

function assertBands(bands: GradeBand[]): void {
  const parsed = bands.map((band) => {
    if (!text(band.label) || typeof band.passing !== 'boolean') {
      ruleInvalid('Each grade band needs a label and a passing flag');
    }
    const min = decimalOf(band.minimum, 'grading.bands.minimum');
    const max = decimalOf(band.maximum, 'grading.bands.maximum');
    if (min.greaterThan(max))
      ruleInvalid('A grade band minimum exceeds its maximum');
    return { band, min, max };
  });
  if (new Set(bands.map((b) => b.label)).size !== bands.length) {
    ruleInvalid('Grade band labels must be unique');
  }
  const sorted = [...parsed].sort((a, b) => a.min.comparedTo(b.min));
  for (let i = 1; i < sorted.length; i += 1) {
    if (!sorted[i].min.greaterThan(sorted[i - 1].max)) {
      ruleInvalid('Grade bands must not overlap');
    }
  }
}

/** Complete, internally consistent curriculum rule, or a 422 refusal. */
export function assertCurriculumRule(
  input: Record<string, unknown>,
): CurriculumRule {
  const missing = missingCurriculumElements(input);
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.INSTITUTION_RULE_INCOMPLETE,
      'The curriculum rule version is incomplete',
      { missing },
    );
  }
  const rule = input as unknown as CurriculumRule;
  if (!(DURATION_UNITS as readonly string[]).includes(rule.duration.unit)) {
    ruleInvalid('Unknown duration unit');
  }
  if (!decimalOf(rule.duration.value, 'duration.value').greaterThan(0)) {
    ruleInvalid('duration.value must be positive');
  }
  if (
    decimalOf(rule.credit.total_required, 'credit.total_required').isNegative()
  ) {
    ruleInvalid('credit.total_required must not be negative');
  }
  assertBands(rule.grading.bands);
  return {
    duration: { value: rule.duration.value.trim(), unit: rule.duration.unit },
    credit: {
      system: rule.credit.system.trim(),
      total_required: rule.credit.total_required.trim(),
      unit_label: rule.credit.unit_label.trim(),
    },
    grading: {
      scale_name: rule.grading.scale_name.trim(),
      bands: rule.grading.bands.map((band) => ({
        label: band.label.trim(),
        minimum: band.minimum.trim(),
        maximum: band.maximum.trim(),
        passing: band.passing,
      })),
    },
    practical: {
      required: rule.practical.required,
      minimum_hours: rule.practical.required
        ? rule.practical.minimum_hours
        : null,
    },
    attachment: {
      required: rule.attachment.required,
      minimum_weeks: rule.attachment.required
        ? rule.attachment.minimum_weeks
        : null,
    },
  };
}
