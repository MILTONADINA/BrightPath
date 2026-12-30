/**
 * Display name for a person whose surname may be absent (feature-40 FR-016,
 * BP-UX-PLAIN-CONTENT-001). A single-part name is valid: the surname is NULL in
 * the API. Joins only the non-blank parts, so no "null" or trailing space appears.
 */
export function formatPersonName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string {
  return [firstName, lastName]
    .map((part) => (part ?? '').trim())
    .filter((part) => part !== '')
    .join(' ');
}
