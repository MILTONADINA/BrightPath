/** Plain words for a refused schema-variant request; never an internal code. */
import { classifyCustodyError, codeIs, custodyErrorCode } from '@/components/boarding/custody/custody-request';

export function variantRefusal(error: unknown): string {
  if (codeIs(custodyErrorCode(error), 'NOT_AUTHORIZED')) {
    return 'Only a platform operator can do this, and the person who drafted a version cannot publish it.';
  }
  const { kind } = classifyCustodyError(error);
  if (kind === 'unavailable') return "This is not available in your school's release.";
  if (kind === 'denied') return 'You do not have access to this information.';
  if (kind === 'not_confirmed') {
    return 'We did not get a confirmation. It may or may not have been saved. Try again: the same attempt is reused.';
  }
  return 'This could not be saved. Check the details and try again.';
}
