/**
 * Capability vocabulary for tertiary course attendance (features/feature-85).
 * Grants are deny-by-default: OWNER-GRANT-001 (which roles hold which capability)
 * is undecided, so no role is granted anything here and role rank never creates
 * authority.
 */
export const TERTIARY_ATTENDANCE_CAPABILITIES = [
  'tertiary.attendance.session.publish',
  'tertiary.attendance.session.correct',
  'tertiary.attendance.roster.read',
  'tertiary.attendance.signal.submit',
  'tertiary.attendance.record.commit',
  'tertiary.attendance.record.correct',
  'tertiary.attendance.qr.issue',
  'tertiary.attendance.qr.respond',
  'tertiary.attendance.nfc.batch',
  'tertiary.attendance.biometric.manage',
  'tertiary.attendance.remark.write',
] as const;

export type TertiaryAttendanceCapability =
  (typeof TERTIARY_ATTENDANCE_CAPABILITIES)[number];

/** Role -> granted capabilities. Intentionally empty until OWNER-GRANT-001 is decided. */
export const TERTIARY_ATTENDANCE_GRANTS: Readonly<
  Record<string, readonly TertiaryAttendanceCapability[]>
> = Object.freeze({});

export function holdsTertiaryAttendanceCapability(
  roles: readonly string[],
  capability: string,
): boolean {
  return roles.some(
    (role) =>
      Object.prototype.hasOwnProperty.call(TERTIARY_ATTENDANCE_GRANTS, role) &&
      TERTIARY_ATTENDANCE_GRANTS[role].some((c) => c === capability),
  );
}
