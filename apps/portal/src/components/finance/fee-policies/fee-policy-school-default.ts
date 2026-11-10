import type { FeePolicySchool } from '@/lib/api/financial/fee-policies';

/**
 * The school a new draft is pre-filled with (ADR-006: one leaf school per draft).
 * The author's own school wins when it is one of their choices; otherwise the
 * only available school. Null means the author must pick one explicitly.
 */
export function defaultFeePolicySchoolId(
  schools: readonly FeePolicySchool[],
  userSchoolId: string | null | undefined,
): string | null {
  if (userSchoolId && schools.some((school) => school.organization_id === userSchoolId)) {
    return userSchoolId;
  }
  return schools.length === 1 ? schools[0].organization_id : null;
}
