/**
 * Pure shape helpers shared by the NON-ACTIVATING feature-11 evidence
 * validators (FR-001, FR-002, FR-003, FR-008, FR-009).
 *
 * Every evidence record these validators see is a repository document parsed
 * from JSON/YAML in CI, so every input is treated as `unknown` and read
 * defensively. No helper here performs I/O, reads a clock or touches Prisma.
 */

export type UnknownRecord = Readonly<Record<string, unknown>>;

export function asRecord(value: unknown): UnknownRecord | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as UnknownRecord;
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** A non-empty array whose every member is a non-empty string. */
export function isNonEmptyStringList(
  value: unknown,
): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => isNonEmptyString(item))
  );
}

/** An array (possibly empty) whose every member is a non-empty string. */
export function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => isNonEmptyString(item));
}

export function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Parses an ISO-8601 date or instant; null for anything that is not one. */
export function parseIsoInstant(value: unknown): number | null {
  if (!isNonEmptyString(value)) return null;
  // Require an ISO-8601 calendar date prefix so locale strings such as
  // "March 3" are never accepted by Date.parse leniency.
  if (
    !/^\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(value)
  ) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

/** ISO 3166-1 alpha-2 shape: exactly two upper-case Latin letters. */
export function isAlpha2Shape(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value);
}

/**
 * The closed country catalogue: the ISO 3166-1 alpha-2 codes of the 54
 * African Union/UN member states the product vision names. A shape-valid code
 * outside this list (for example `XX`) is refused; widening the list is a
 * reviewed change, never an implicit wildcard.
 */
export const AFRICAN_ISO_3166_ALPHA2_CODES: readonly string[] = Object.freeze([
  'AO',
  'BF',
  'BI',
  'BJ',
  'BW',
  'CD',
  'CF',
  'CG',
  'CI',
  'CM',
  'CV',
  'DJ',
  'DZ',
  'EG',
  'ER',
  'ET',
  'GA',
  'GH',
  'GM',
  'GN',
  'GQ',
  'GW',
  'KE',
  'KM',
  'LR',
  'LS',
  'LY',
  'MA',
  'MG',
  'ML',
  'MR',
  'MU',
  'MW',
  'MZ',
  'NA',
  'NE',
  'NG',
  'RW',
  'SC',
  'SD',
  'SL',
  'SN',
  'SO',
  'SS',
  'ST',
  'SZ',
  'TD',
  'TG',
  'TN',
  'TZ',
  'UG',
  'ZA',
  'ZM',
  'ZW',
]);

export function isCatalogueCountryCode(value: unknown): value is string {
  return isAlpha2Shape(value) && AFRICAN_ISO_3166_ALPHA2_CODES.includes(value);
}

/** Frozen, de-duplicated copy preserving first-seen order. */
export function freezeReasons<T extends string>(
  reasons: Iterable<T>,
): readonly T[] {
  return Object.freeze([...new Set(reasons)]);
}
