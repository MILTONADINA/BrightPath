import type { ProgrammeMeasureKind } from '@/lib/api/alumni-programme-report';
import { classifyMentorshipError, MENTORSHIP_ERROR_TEXT } from '../mentorship/mentorship-errors';
import type { ReportError, ReportErrorKind } from './programme-report-ui';

export const MEASURE_LABEL: Record<ProgrammeMeasureKind, string> = {
  CONNECTION: 'Connections',
  MEETING: 'Meeting frequency',
  FEEDBACK: 'Learner feedback',
  OUTCOME: 'Authorised outcome measures',
};

export function classifyReportError(e: unknown): ReportError {
  const base = classifyMentorshipError(e);
  if (base.code === 'MENTORSHIP.INVENTORY_NOT_ACTIVE') return { kind: 'inventory-not-active', code: base.code };
  return base;
}

export const REPORT_ERROR_TEXT: Record<ReportErrorKind, string> = {
  ...MENTORSHIP_ERROR_TEXT,
  'not-found': 'This inventory was not found, or you are not allowed to act on it.',
  capability: 'You do not have permission for this programme report action.',
  'inventory-not-active': 'This inventory is not active, so this action is not available.',
};

/** True when the error means the caller may not use this screen or action. */
export function isDenied(e: ReportError | null): boolean {
  return !!e && (e.kind === 'capability' || e.kind === 'release-disabled');
}
