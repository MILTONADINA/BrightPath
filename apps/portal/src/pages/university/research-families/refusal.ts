import { parseResearchError } from '@/pages/university/research-supervision/research-error.helper';

export const COULD_NOT_LOAD = 'Could not load. Try again.';
export const NOT_IN_RELEASE = "This is not available in your school's release.";

/** The sentence for a refused or failed write; never says it was done. */
export function writeRefusal(error: unknown): string {
  const parsed = parseResearchError(error);
  if (parsed.kind === 'disabled') return NOT_IN_RELEASE;
  if (parsed.kind === 'offline') return 'Not confirmed: the connection was lost. Retrying will not create a second record.';
  if (parsed.kind === 'denied' || parsed.kind === 'refused') return parsed.message;
  if (parsed.kind === 'validation') return 'Some details are not valid. Check the form and try again.';
  return 'Something went wrong. Please try again.';
}
