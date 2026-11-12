import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-001 / US-85.1: course attendance activates on its own flag. Biometric capture,
 * exam-eligibility bars, warnings and guardian disclosure each carry a separate flag
 * and are never implied by it. Pure: no I/O, no clock.
 */
export interface TertiaryAttendanceFlags {
  courseAttendance: boolean;
  biometric: boolean;
  examEligibilityBar: boolean;
  warnings: boolean;
  guardianDisclosure: boolean;
}

export interface TertiaryAttendanceActivation {
  /** Capture and publication may run (admitted attendance operation only). */
  attendanceOperations: boolean;
  /** Secondary effects exposed: always false while attendance itself is off. */
  exposed: {
    biometric: boolean;
    examEligibilityBar: boolean;
    warnings: boolean;
    guardianDisclosure: boolean;
  };
  denial: ErrorCode | null;
}

/** Fail closed: anything other than a literal `true` counts as off. */
const on = (v: unknown): boolean => v === true;

export function attendanceActivation(
  flags: Partial<TertiaryAttendanceFlags> | null | undefined,
): TertiaryAttendanceActivation {
  const attendance = on(flags?.courseAttendance);
  return {
    attendanceOperations: attendance,
    exposed: {
      biometric: attendance && on(flags?.biometric),
      examEligibilityBar: attendance && on(flags?.examEligibilityBar),
      warnings: attendance && on(flags?.warnings),
      guardianDisclosure: attendance && on(flags?.guardianDisclosure),
    },
    denial: attendance ? null : ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
  };
}

/** Route family names that FR-001 requires to stay separately activated. */
export const TERTIARY_ATTENDANCE_ROUTE_PREFIX = '/tertiary/attendance';

export function assertAttendanceOperationAdmitted(
  flags: Partial<TertiaryAttendanceFlags> | null | undefined,
): ErrorCode | null {
  return attendanceActivation(flags).denial;
}
