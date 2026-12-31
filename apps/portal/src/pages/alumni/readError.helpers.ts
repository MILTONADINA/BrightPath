import { alumniErrorCode, newAlumniMutationIdentity } from '@/lib/api/alumni-onboarding';

/** Plain message for a refused or failed alumni request (INV-TRUTH-001). */
export function alumniFailureMessage(error: unknown, fallback: string): string {
  const code = alumniErrorCode(error) ?? '';
  if (code.includes('RELEASE')) return "This is not available in your school's release.";
  if (code === 'ALUMNI.CAPABILITY.MISSING' || code === 'OPERATION.NOT_PERMITTED') return 'You do not have permission to do this.';
  if (code === 'RESOURCE.NOT_FOUND') return 'No matching record was found for your sign-in.';
  if (code === 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED')
    return 'Only a person your school has named as an approver can publish this.';
  if (code === 'ALUMNI.VERSION.STALE') return 'This changed since you loaded it. Reload and try again.';
  return fallback;
}

export function newWriteIdentity() {
  return newAlumniMutationIdentity();
}

export const READ_FAILED = 'Could not load. Try again.';
export const WRITE_FAILED = 'The request did not complete. Reload to see the current state.';
