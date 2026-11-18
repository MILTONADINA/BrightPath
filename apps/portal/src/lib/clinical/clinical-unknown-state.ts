/**
 * FR-012 (INV-SEC-005, INV-TRUTH-015): unknown clinical state is displayed as
 * unknown, never as a reassuring default.
 *
 * A null, undefined, blank or "not captured" clinical value means only that no
 * record exists. It is never proof that a learner has no allergy, no condition
 * or was not treated. Every clinical screen renders clinical values through
 * these helpers so that no screen can invent "None", "No allergy",
 * "Not treated", "Not given" or "No treatment" out of a missing value.
 */

export const NOT_RECORDED = 'Not recorded';
export const UNKNOWN = 'Unknown';
/** UX copy, feature 07 "No record". */
export const NOT_RECORDED_EXPLAINED =
  'Not recorded. This does not mean no treatment was given.';

/**
 * Phrases software must never produce for a missing value. Exported so tests
 * and reviewers can assert none of them is emitted by a default.
 */
export const FORBIDDEN_DEFAULT_PHRASES: readonly string[] = [
  'none',
  'no allergy',
  'no allergies',
  'nka',
  'nkda',
  'not treated',
  'not given',
  'no treatment',
  'no medication',
  'no condition',
  'healthy',
  'n/a',
];

/** True when the value carries no recorded clinical content. */
export function isClinicallyUnrecorded(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (typeof value === 'number') return Number.isNaN(value);
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * Display a recorded clinical text value. A missing value is "Not recorded".
 * Recorded clinician text is shown as written: only a missing value is ever
 * replaced, so the software never authors clinical content.
 */
export function clinicalText(value: string | null | undefined): string {
  return isClinicallyUnrecorded(value) ? NOT_RECORDED : String(value).trim();
}

/** Display a recorded clinical number with its unit; missing is "Not recorded". */
export function clinicalMeasure(
  value: number | string | null | undefined,
  unit?: string,
): string {
  if (isClinicallyUnrecorded(value)) return NOT_RECORDED;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(numeric)) return NOT_RECORDED;
  return unit ? `${numeric} ${unit}` : String(numeric);
}

/**
 * Display a recorded yes/no clinical fact (for example "allergy confirmed").
 * Null is "Unknown": a missing answer is not a "no".
 */
export function clinicalYesNo(
  value: boolean | null | undefined,
  labels: { yes: string; no: string },
): string {
  if (value === null || value === undefined) return UNKNOWN;
  return value ? labels.yes : labels.no;
}

/**
 * Display a list of recorded clinical facts (allergies, conditions, prior
 * administrations). An empty or missing list is "Not recorded", never "None".
 */
export function clinicalList(
  values: readonly (string | null | undefined)[] | null | undefined,
): string {
  const recorded = (values ?? []).filter((v) => !isClinicallyUnrecorded(v));
  return recorded.length === 0 ? NOT_RECORDED : recorded.map((v) => String(v).trim()).join(', ');
}

/**
 * Display the administration history of an order. No administration records
 * means "not recorded", with the registered explanation that this is not proof
 * the dose was or was not given (FR-004, US-07.4).
 */
export function administrationHistoryStatus(count: number | null | undefined): string {
  if (count === null || count === undefined || Number.isNaN(count) || count <= 0) {
    return NOT_RECORDED_EXPLAINED;
  }
  return count === 1 ? '1 administration recorded' : `${count} administrations recorded`;
}

/**
 * Display a server status code for a clinical record. An unknown or missing
 * status is "Unknown"; only listed statuses get a label.
 */
export function clinicalStatusLabel(
  status: string | null | undefined,
  labels: Readonly<Record<string, string>>,
): string {
  if (isClinicallyUnrecorded(status)) return UNKNOWN;
  return Object.prototype.hasOwnProperty.call(labels, String(status))
    ? labels[String(status)]
    : UNKNOWN;
}

/**
 * Support reference for an error: only the stable error code, never a message,
 * learner identifier or clinical content (FR-012 / INV-SEC-005).
 */
export function clinicalSupportReference(code: string | null | undefined): string {
  const safe = typeof code === 'string' && /^[A-Z0-9_.]{1,64}$/.test(code) ? code : 'UNKNOWN';
  return `Support reference: ${safe}`;
}
