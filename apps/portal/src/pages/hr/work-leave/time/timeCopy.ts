/**
 * Feature 43 time and capture copy (FR-004, FR-005, FR-008, FR-009).
 *
 * Errors are classified by the shared `classifyWorkLeaveError` (envelope code,
 * never HTTP status). The shared message helper only speaks of timesheets and
 * assessments, so the time/capture wording lives here. No copy in this module
 * ever calls a day "absent": a missing or failed capture is unresolved
 * evidence, never absence or misconduct.
 */
import { classifyWorkLeaveError, type WorkLeaveError } from '../assessments/workLeaveErrors';

export const UNRESOLVED_LABEL = 'Time evidence unresolved';

export const UNRESOLVED_EXPLANATION =
  'No accepted time observation exists for this scheduled day. This is not a finding of absence or misconduct; it only means the time has not been confirmed yet.';

export const HIGH_RISK_REASON = 'Requires impact assessment and accessible alternative';

export const APPROVAL_PROCESS_COPY =
  'These settings are read-only here. Changes are made by the approval process, not on this screen.';

export const PRIVACY_COPY =
  'This screen never asks for your location and never reads fingerprints, faces or any other biometric data.';

export const TIMEZONE_COPY = "Times are entered in this device's time zone.";

export const CHANNEL_LABEL: Record<string, string> = {
  MANUAL: 'Manual entry',
  QR: 'QR code',
  CARD: 'Card',
  LOCATION: 'Location',
  BIOMETRIC: 'Biometric',
};

export function channelLabel(channel: string): string {
  return CHANNEL_LABEL[channel] ?? 'Other capture channel';
}

export type DayTone = 'warning' | 'success' | 'info' | 'neutral';

export interface DayStateCopy {
  label: string;
  tone: DayTone;
}

/** Day status labels. Unknown states get a neutral label, never an inferred one. */
export function dayStateCopy(state: string): DayStateCopy {
  switch (state) {
    case 'TIME_EVIDENCE_UNRESOLVED':
      return { label: UNRESOLVED_LABEL, tone: 'warning' };
    case 'OBSERVED':
      return { label: 'Time observed', tone: 'success' };
    case 'DISPUTED':
      return { label: 'Observation disputed', tone: 'warning' };
    case 'LEAVE':
      return { label: 'On approved leave', tone: 'info' };
    case 'NOT_SCHEDULED':
      return { label: 'Not scheduled', tone: 'neutral' };
    default:
      return { label: 'Status not recognised', tone: 'neutral' };
  }
}

export type TimeErrorKind = WorkLeaveError['kind'] | 'captureNotAdmitted';

export interface TimeError {
  kind: TimeErrorKind;
  code: string | null;
}

/** Shared classification plus the capture-specific codes the shared table does not name. */
export function classifyTimeError(error: unknown): TimeError {
  const base = classifyWorkLeaveError(error);
  if (base.code === 'WORK_LEAVE.CAPTURE.NOT_ADMITTED') return { kind: 'captureNotAdmitted', code: base.code };
  return base;
}

export function isTimeDenied(kind: TimeErrorKind): boolean {
  return kind === 'disabled' || kind === 'denied' || kind === 'captureNotAdmitted';
}

/** Plain-language message for a time or capture error. Never includes raw server text. */
export function timeErrorMessage(error: TimeError): string {
  switch (error.kind) {
    case 'disabled':
      return 'Time evidence is not available in this release.';
    case 'denied':
      return 'You do not have permission for this time evidence here.';
    case 'captureNotAdmitted':
      return 'This capture channel is not admitted for this school.';
    case 'stale':
      return 'This entry already has a correction. Reload the day and correct the latest version.';
    case 'invalid':
      return 'Some details are not valid. Check the dates (at most 31 days) and fields and try again.';
    case 'notFound':
      return 'No staff record or entry was found in your scope.';
    case 'rateLimited':
      return 'Too many attempts. Wait a moment and try again.';
    case 'offline':
      return 'No answer was received. Nothing is saved on this device. Retry when you are connected; a retry is never applied twice.';
    default:
      return 'Something went wrong. Nothing was changed. Try again.';
  }
}

export const UNCERTAINTY_OPTIONS: ReadonlyArray<{ seconds: number; label: string }> = [
  { seconds: 0, label: 'Exact' },
  { seconds: 300, label: 'Within 5 minutes' },
  { seconds: 900, label: 'Within 15 minutes' },
  { seconds: 1800, label: 'Within 30 minutes' },
  { seconds: 3600, label: 'Within 1 hour' },
  { seconds: 7200, label: 'Within 2 hours' },
  { seconds: 14400, label: 'Within 4 hours' },
];

export function uncertaintyLabel(seconds: number): string {
  const known = UNCERTAINTY_OPTIONS.find((o) => o.seconds === seconds);
  if (known) return known.label;
  return `Within ${Math.round(seconds / 60)} minutes`;
}

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;
