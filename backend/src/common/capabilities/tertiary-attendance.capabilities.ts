/**
 * Capability vocabulary for tertiary course attendance (features/feature-85).
 * No role is granted anything: the admission guard reads the stored school grant
 * (school-capability.catalogue.ts) and passes on the ids the caller holds.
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

/** `held` is what the admission guard proved for this request, never role names. */
export function holdsTertiaryAttendanceCapability(
  held: readonly string[],
  capability: string,
): boolean {
  return held.includes(capability);
}
