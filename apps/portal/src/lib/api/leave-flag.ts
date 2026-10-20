import axios from 'axios';

/** The registered answer for an operation the tenant has not been admitted to. */
export const LEAVE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED';

/**
 * The leave routes answer 404 with the RELEASE.OPERATION.DISABLED code while
 * the tenant's `staff.hr.enabled` flag is off (the family is absent, not
 * empty-by-error). Only that exact answer means "no leave queue"; any other
 * 404 (a mistyped route, a missing record) and every other failure must still
 * reach the caller.
 */
export function isLeaveFamilyAbsent(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 404) return false;
  const body: unknown = error.response.data;
  if (typeof body !== 'object' || body === null || !('error' in body)) return false;
  const detail = body.error;
  return (
    typeof detail === 'object' &&
    detail !== null &&
    'code' in detail &&
    detail.code === LEAVE_OPERATION_DISABLED
  );
}
