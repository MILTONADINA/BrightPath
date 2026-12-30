import { ErrorCode } from '../common/errors/error-codes';
import {
  attendanceActivation,
  TertiaryAttendanceFlags,
} from './tertiary-attendance-activation.helper';

/**
 * FR-010 / US-85.8: biometric, QR and NFC capture are separate operations, each with
 * its own approval record. Approving one never enables another, and a method listed
 * in a document is not activated. Manual capture needs only course attendance.
 */
export const CAPTURE_METHODS = ['manual', 'qr', 'nfc', 'biometric'] as const;
export type CaptureMethod = (typeof CAPTURE_METHODS)[number];

/** Per-method operation identities, one release-profile row each. */
export const CAPTURE_METHOD_OPERATIONS: Readonly<
  Record<CaptureMethod, string>
> = {
  manual: 'tertiary.attendance.record.commit',
  qr: 'tertiary.attendance.qr.respond',
  nfc: 'tertiary.attendance.nfc.batch',
  biometric: 'tertiary.attendance.biometric.manage',
};

export type MethodApprovals = Partial<Record<CaptureMethod, boolean>>;

export interface MethodGateVerdict {
  allowed: boolean;
  code: ErrorCode | null;
  /** Names the missing decision so a denial is attributable. */
  missing: string | null;
}

export function captureMethodGate(
  method: string,
  approvals: MethodApprovals | null | undefined,
  flags: Partial<TertiaryAttendanceFlags> | null | undefined,
): MethodGateVerdict {
  const activation = attendanceActivation(flags);
  if (activation.denial) {
    return {
      allowed: false,
      code: activation.denial,
      missing: 'courseAttendance',
    };
  }
  if (!(CAPTURE_METHODS as readonly string[]).includes(method)) {
    return {
      allowed: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      missing: 'method.unknown',
    };
  }
  const m = method as CaptureMethod;
  if (m === 'manual') return { allowed: true, code: null, missing: null };
  if (approvals?.[m] !== true) {
    return {
      allowed: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      missing: `${m}.approval`,
    };
  }
  return { allowed: true, code: null, missing: null };
}
