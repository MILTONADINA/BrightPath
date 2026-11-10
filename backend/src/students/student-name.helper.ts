/**
 * FR-016 (feature-40, BP-UX-PLAIN-CONTENT-001): a learner may have no surname
 * (single-part names are common in the target countries). "No surname" is
 * stored as NULL, never as an empty or whitespace-only string.
 */

/** Maps a blank surname to null so it is never stored; other values pass through. */
export function blankLastNameToNull(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
}

/**
 * Display name when the surname may be absent: joins only the non-blank parts,
 * so a single-part name never renders as "Amina null" or with a trailing space.
 */
export function formatStudentName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string {
  return [firstName, lastName]
    .map((part) => (part ?? '').trim())
    .filter((part) => part !== '')
    .join(' ');
}
