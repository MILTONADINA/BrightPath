/**
 * Feature 89 release-profile gate (LB-07 / PROFILE-R1).
 *
 * Timetable rows are list B of FIRST_SCHOOL_PORTAL_V1. PROFILE-R1 is unsigned,
 * so the portal must not mount draft, publish, class, teacher or slot tabs.
 * Nothing in the client may flip this on.
 */
export const TIMETABLE_RELEASE_PROFILE_ENABLED = false;

export function timetableAuthoringTabsEnabled(
  enabled: boolean = TIMETABLE_RELEASE_PROFILE_ENABLED,
): boolean {
  return enabled === true;
}
