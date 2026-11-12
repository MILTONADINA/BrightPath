/**
 * Feature 40 FR-016: single-part names, free-form addresses and configurable
 * name/family labels for staff-facing person forms (student admission and
 * edit, guardian records). Pure helpers so the row tests can pin them.
 */

/** Labels a school can configure; the defaults never assume a Western order. */
export interface UxPersonNameLabels {
  given: string;
  family: string;
  hint: string;
}

export const UX_DEFAULT_NAME_LABELS: UxPersonNameLabels = {
  given: 'Given name or names',
  family: 'Family name',
  hint: 'Enter at least one name. A single name is fine; leave the other box empty.',
};

/** One name part is enough (FR-016); whitespace alone is not a name. */
export function hasOneNamePart(given: string | null | undefined, family: string | null | undefined): boolean {
  return Boolean(given?.trim()) || Boolean(family?.trim());
}

/**
 * The wire value for a single-part name. Backend DTOs that still declare
 * `last_name: string` accept an empty string (@IsString, no @IsNotEmpty);
 * a name written in the family box only is kept where it was typed.
 */
export function namePartsForWire(given: string, family: string): { first_name: string; last_name: string } {
  return { first_name: given.trim(), last_name: family.trim() };
}

/** Free-form address: keep the lines as written, drop only empty ones. */
export function normaliseAddressLines(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join('\n');
}
