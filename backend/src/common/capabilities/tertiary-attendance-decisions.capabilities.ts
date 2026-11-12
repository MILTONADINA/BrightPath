/**
 * Capability vocabulary of feature 86 (tertiary attendance decisions),
 * BPB-TERTIARY-ATTENDANCE-DECISIONS.
 *
 * Names are working labels: the target shape domain.resource.action is
 * assigned together with catalogue_operation_id at the LB-09 row freeze.
 * Declaring a name creates NO authority. Grants are deny-by-default under
 * OWNER-GRANT-001: authority exists only as a current, unexpired, unrevoked row
 * in `tertiary_attendance_capability_grants` for the exact user, capability
 * and school leaf. A role title, rank or wildcard never satisfies a check
 * (INV-AUTHZ-001); the route role gate only narrows who may reach the route.
 */
export const TERTIARY_ATTENDANCE_CAPABILITIES = [
  'tertiary.attendance.projection.read',
  'tertiary.attendance.eligibility.decide',
  'tertiary.attendance.eligibility.read',
  'tertiary.attendance.notice.issue',
  'tertiary.attendance.excuse.request',
  'tertiary.attendance.excuse.decide',
  'tertiary.attendance.excuse.evidence.review',
  'tertiary.attendance.late_policy.configure',
  'tertiary.analytics.engagement.read',
  'tertiary.attendance.exception.request',
  'tertiary.attendance.exception.approve',
  'tertiary.attendance.appeal.file',
  'tertiary.attendance.appeal.review',
  'tertiary.attendance.audit.read',
  'tertiary.attendance.capture_method.evidence.record',
  'tertiary.attendance.boundary_case.record',
] as const;

export type TertiaryAttendanceCapability =
  (typeof TERTIARY_ATTENDANCE_CAPABILITIES)[number];
