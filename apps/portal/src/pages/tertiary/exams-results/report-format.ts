/**
 * US-87.11 report presentation helpers. A report is labelled complete only
 * when the backend envelope says `completeness: 'complete'`; anything else is
 * partial. Suppressed cells never reveal a value.
 */
import type {
  TertiaryReportEnvelope,
  TertiaryReportKind,
  TertiarySuppressibleCell,
} from '@/lib/api/tertiary-exams-results';

export const SUPPRESSED_TEXT = 'Suppressed (small group)';

export const REPORT_KIND_LABEL: Record<TertiaryReportKind, string> = {
  registration: 'Registrations',
  'venue-utilisation': 'Venue utilisation',
  'sitting-attendance': 'Sitting attendance',
  'grading-version': 'Grade distribution by grading version',
};

export function isSuppressibleCell(value: unknown): value is TertiarySuppressibleCell {
  return (
    typeof value === 'object' &&
    value !== null &&
    'suppressed' in value &&
    typeof (value as { suppressed: unknown }).suppressed === 'boolean' &&
    'value' in value
  );
}

export function formatReportCell(value: unknown): string {
  if (isSuppressibleCell(value)) {
    if (value.suppressed || value.value === null) return SUPPRESSED_TEXT;
    return String(value.value);
  }
  if (value === null || value === undefined) return 'Not recorded';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function isReportComplete(report: Pick<TertiaryReportEnvelope, 'completeness'>): boolean {
  return report.completeness === 'complete';
}

const COLUMN_LABEL: Record<string, string> = {
  status: 'Status',
  count: 'Count',
  slot_id: 'Exam slot',
  venue_id: 'Venue',
  capacity: 'Capacity',
  seats_reserved: 'Seats reserved',
  attendance_status: 'Attendance',
  source: 'Source',
  version: 'Grading version',
};

export function columnLabel(key: string): string {
  return COLUMN_LABEL[key] ?? key.replace(/_/g, ' ');
}

/** Stable column order: union of row keys in first-seen order. */
export function reportColumns(rows: Array<Record<string, unknown>>): string[] {
  const seen: string[] = [];
  rows.forEach((row) => {
    Object.keys(row).forEach((k) => {
      if (!seen.includes(k)) seen.push(k);
    });
  });
  return seen;
}
