import { Logger } from '@nestjs/common';

const logger = new Logger('TimetableSignals');

/** Operational signals (feature 89, FR-018). */
export type TimetableSignal =
  | 'timetable_publish_total'
  | 'timetable_withdraw_total'
  | 'timetable_resource_conflict_total'
  | 'timetable_validation_failure_total'
  | 'timetable_view_denied_total';

/**
 * Emit one structured counter line. Labels carry outcome/kind only: never a name,
 * schedule or identifier (signals are aggregated by log-based metrics; owner and
 * runbook: docs/runbooks/TIMETABLE_PUBLICATION_RUNBOOK.md).
 */
export function recordTimetableSignal(
  metric: TimetableSignal,
  labels: Readonly<Record<string, string>>,
): void {
  logger.log(JSON.stringify({ metric, value: 1, labels }));
}
