import axios from 'axios';

/**
 * The leave routes answer 404 while the tenant's `staff.hr.enabled` flag is
 * off (the family is absent, not empty-by-error). Only that answer means "no
 * leave queue"; every other failure must still reach the caller.
 */
export function isLeaveFamilyAbsent(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}
