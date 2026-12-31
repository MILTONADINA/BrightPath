/** What the subject screen says when a write is refused. */
/** The server answered and refused: nothing was written, and the cause is named (BP-GLOBAL-AC-005). */
export const CREATE_REFUSED = {
  conflict: 'A subject with this code or name already exists at this school.',
  disabled: 'Saving a subject is not available for your school yet. Nothing was saved.',
  denied: 'You do not have permission to change subjects for this school. Nothing was saved.',
  error: 'The subject was not created. Check the values and try again.',
} as const;

export const ARCHIVE_REFUSED = {
  conflict: 'This subject changed since you opened it. Reload and try again.',
  disabled: 'Archiving a subject is not available for your school yet. Nothing was archived.',
  denied: 'You do not have permission to change subjects for this school. Nothing was archived.',
  error: 'The subject was not archived. Try again.',
} as const;
