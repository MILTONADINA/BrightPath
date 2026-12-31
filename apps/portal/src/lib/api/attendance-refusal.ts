/** Reading the coded refusals of the attendance routes (split from attendance-configured.ts). */
import { isAxiosError } from 'axios';

/** The coded refusal the backend returns, or null when the error is not one. */
export interface AttendanceApiRefusal {
  status: number | null;
  code: string;
  message: string;
  details: Record<string, unknown> | null;
}

/** Codes that mean "your local marks were taken against an old version". */
export const ATTENDANCE_VERSION_CONFLICT_CODES = [
  'ATTENDANCE_ROSTER_CONFLICT',
  'ATTENDANCE_POLICY_CONFLICT',
] as const;

/** Read the backend error envelope ({ error: { code, message, details } }). */
export function readAttendanceRefusal(error: unknown): AttendanceApiRefusal | null {
  if (!isAxiosError(error) || !error.response) return null;
  const body = error.response.data as
    | {
        error?: { code?: unknown; message?: unknown; details?: unknown };
        code?: unknown;
        message?: unknown;
      }
    | undefined;
  const envelope = body?.error ?? body;
  if (!envelope || typeof envelope.code !== 'string') return null;
  const details =
    'details' in envelope && envelope.details && typeof envelope.details === 'object'
      ? (envelope.details as Record<string, unknown>)
      : null;
  return {
    status: error.response.status ?? null,
    code: envelope.code,
    message: typeof envelope.message === 'string' ? envelope.message : envelope.code,
    details,
  };
}

/** True when the request may have reached the server (no answer or a 5xx). */
export function isIndeterminate(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !error.response || (status !== undefined && status >= 500);
}
