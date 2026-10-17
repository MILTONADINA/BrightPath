import type { Prisma } from '@prisma/client';
import {
  DAY_EVIDENCE_STATUSES,
  type ScheduleVersionView,
  type TimesheetEntry,
  type TimesheetFlags,
} from '../common/graph-work-and-leave-policy-helper';

/** Stored JSON is untrusted at the policy boundary; malformed history fails closed. */
function invalid(): never {
  throw new Error('Invalid stored work-and-leave JSON');
}
function object(value: Prisma.JsonValue): Prisma.JsonObject {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return invalid();
  return value;
}
function array(value: Prisma.JsonValue): Prisma.JsonArray {
  return Array.isArray(value) ? value : invalid();
}
function string(value: Prisma.JsonValue | undefined): string {
  return typeof value === 'string' ? value : invalid();
}
function number(value: Prisma.JsonValue | undefined): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : invalid();
}
function boolean(value: Prisma.JsonValue | undefined): boolean {
  return typeof value === 'boolean' ? value : invalid();
}
export function readShifts(
  value: Prisma.JsonValue,
): ScheduleVersionView['shifts'] {
  return array(value).map((item) => {
    const row = object(item);
    return {
      weekday: number(row.weekday),
      starts_at: string(row.starts_at),
      ends_at: string(row.ends_at),
    };
  });
}
export function readTimesheetFlags(value: Prisma.JsonValue): TimesheetFlags {
  const row = object(value);
  return {
    disputed_entries: boolean(row.disputed_entries),
    leave_overlap: boolean(row.leave_overlap),
    unresolved_days: number(row.unresolved_days),
  };
}
export function readTimesheetEntries(
  value: Prisma.JsonValue,
): TimesheetEntry[] {
  return array(value).map((item) => {
    const row = object(item);
    const status = DAY_EVIDENCE_STATUSES.find(
      (status) => status === row.status,
    );
    if (!status || !Array.isArray(row.observation_ids)) return invalid();
    return {
      date: string(row.date),
      status,
      observation_ids: row.observation_ids.map(string),
      leave_request_id:
        row.leave_request_id === null ? null : string(row.leave_request_id),
      scheduled_minutes: number(row.scheduled_minutes),
      proposed_minutes: number(row.proposed_minutes),
      approved_minutes:
        row.approved_minutes === null ? null : number(row.approved_minutes),
    };
  });
}
export function readCriterionCodes(value: Prisma.JsonValue): string[] {
  return array(value).map((item) => string(object(item).code));
}
export function readAssessmentSources(value: Prisma.JsonValue) {
  return array(value).map((item) => {
    const row = object(item);
    return {
      kind: string(row.kind),
      id: string(row.id),
      version: number(row.version),
      verified: row.verified === undefined ? false : boolean(row.verified),
    };
  });
}
