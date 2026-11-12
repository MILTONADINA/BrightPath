/**
 * Display helpers for the boarding transition screens. Dates use the
 * locale-aware formatter; names are never concatenated into sentences.
 */

import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/**
 * Convert a `datetime-local` input value to ISO 8601. Returns null for an
 * empty or invalid value so a missing observation is never sent as "now".
 */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function learnerLabel(row: Pick<LeaveRequestRow, 'students' | 'student_id'>): string {
  const student = row.students;
  const name = [student?.first_name, student?.last_name].filter(Boolean).join(' ').trim();
  if (name) return name;
  return 'Learner (name not shown)';
}

/** Status words shown as text (never colour alone). */
const STATUS_LABELS: Record<string, string> = {
  pending: 'Waiting for decision',
  approved: 'Approved, not departed',
  rejected: 'Rejected',
  departed: 'Departed',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export function leaveStatusLabel(status: string | null): string {
  if (!status) return 'Status not recorded';
  return STATUS_LABELS[status] ?? 'Status not recorded';
}

/**
 * A departed leave whose expected return has passed and has no recorded
 * arrival is "overdue, not arrived": an unknown physical state, never absent,
 * at home or a conduct label (FR-013).
 */
export function isOverdueNotArrived(row: LeaveRequestRow, now: Date = new Date()): boolean {
  if (row.status !== 'departed' || row.sign_in_time) return false;
  const expected = new Date(row.leave_end);
  return !Number.isNaN(expected.getTime()) && expected.getTime() < now.getTime();
}
