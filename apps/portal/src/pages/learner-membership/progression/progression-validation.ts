/**
 * Client checks for the progression forms. They mirror the backend DTO bounds for a quick
 * answer only; the backend remains authoritative (CLAUDE.md rule 10). Messages say what to
 * enter, never blame the person.
 */
import {
  PROGRESSION_COMPONENT_KEY_PATTERN,
  PROGRESSION_EVIDENCE_MAX,
  PROGRESSION_LOCAL_DATE_PATTERN,
  PROGRESSION_REF_PATTERN,
  PROGRESSION_UUID_PATTERN,
  type ProgressionEvidenceComponent,
} from '@/lib/api/learner-membership/progression';

export const REASON_MIN = 3;
export const REASON_MAX = 2000;
export const REF_HELP = 'Letters, digits and . _ : / - only, starting with a letter or digit, at most 200 characters.';
export const UUID_HELP = 'The reference shown on the record it points to.';
export const COMPONENT_KEY_HELP = 'Lower-case letters, digits and . _ - only, starting with a letter, at most 64 characters.';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function checkRef(value: string): string | undefined {
  return PROGRESSION_REF_PATTERN.test(value.trim()) ? undefined : `Enter a valid reference. ${REF_HELP}`;
}
export function checkUuid(value: string): string | undefined {
  return PROGRESSION_UUID_PATTERN.test(value.trim()) ? undefined : `Enter a valid reference. ${UUID_HELP}`;
}
export function checkDate(value: string): string | undefined {
  return PROGRESSION_LOCAL_DATE_PATTERN.test(value) ? undefined : 'Enter the date this takes effect.';
}
export function checkReason(value: string): string | undefined {
  const length = value.trim().length;
  return length >= REASON_MIN && length <= REASON_MAX
    ? undefined
    : `Enter the reason in ${REASON_MIN} to ${REASON_MAX} characters.`;
}

/** Errors per evidence row, keyed by row index; an empty map means every row is valid. */
export function checkEvidenceComponents(components: ProgressionEvidenceComponent[]): Record<number, string> {
  const errors: Record<number, string> = {};
  if (components.length > PROGRESSION_EVIDENCE_MAX) {
    errors[PROGRESSION_EVIDENCE_MAX] = `At most ${PROGRESSION_EVIDENCE_MAX} evidence items can be cited.`;
  }
  const seen = new Set<string>();
  components.forEach((component, index) => {
    if (!PROGRESSION_COMPONENT_KEY_PATTERN.test(component.key)) {
      errors[index] = `Enter a valid evidence name. ${COMPONENT_KEY_HELP}`;
    } else if (seen.has(component.key)) {
      errors[index] = 'Each evidence item can be cited once.';
    } else if (!PROGRESSION_REF_PATTERN.test(component.version_ref.trim())) {
      errors[index] = `Enter a valid version reference. ${REF_HELP}`;
    }
    seen.add(component.key);
  });
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some((value) => value !== undefined);
}
