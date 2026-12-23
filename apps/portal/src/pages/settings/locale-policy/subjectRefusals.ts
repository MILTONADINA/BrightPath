/** What the subject screen says when a write is refused, and when it cannot know. */
import { localePolicyResponseLost } from '@/lib/api/locale-policy';

/** A server error does not say whether the write happened: it stays indeterminate. */
export function subjectOutcomeUnknown(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return localePolicyResponseLost(error) || (status !== undefined && status >= 500);
}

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
