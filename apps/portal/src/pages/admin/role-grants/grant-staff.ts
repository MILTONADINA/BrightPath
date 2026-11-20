import type { Staff } from '@/lib/api/staff';

// GET /staff directory scalar projection (staff-directory-select.ts).
// profile_id is the profiles.id principal; user_id is a separate public account.
// The existing general Staff type omits this field; never infer it from user_id.
export interface GrantStaff extends Staff {
  profile_id?: string | null;
}
