/**
 * Feature 43 (BPA-WORK-AND-LEAVE) timesheet client: FR-010 / US-43.6.
 *
 * Backend: backend/src/staff/work-leave/work-leave-timesheet.controller.ts.
 * Every call goes through the NestJS backend (`backendApi`). Every mutation
 * carries a body `intent_id` and the same value as the `Idempotency-Key`
 * header, so a caller that retries after a lost response (same intent, same
 * body) receives the committed result instead of a second effect.
 *
 * Nothing in this module approves a timesheet on its own: approval is only
 * ever the explicit `approveTimesheet` call a human triggers.
 */
import { backendApi } from '@/lib/api/backendApi';

/** Entry states derived by the backend (work-leave-timesheet.helper.ts). */
export type WorkLeaveTimesheetEntryState =
  | 'OBSERVED'
  | 'UNRESOLVED'
  | 'DISPUTED'
  | 'LEAVE'
  | 'LEAVE_OVERLAP'
  | 'CORRECTED';

/** Entry states that need explicit human review before approval (REVIEW_STATES). */
export const WORK_LEAVE_REVIEW_STATES: readonly WorkLeaveTimesheetEntryState[] = [
  'DISPUTED',
  'UNRESOLVED',
  'LEAVE_OVERLAP',
];

export interface WorkLeaveTimesheetEntry {
  /**
   * Stored entry id. The current prepare response does not return it; when it
   * is absent the entry cannot be named in `reviewed_entry_ids`, so approval of
   * a sheet with entries needing review stays unavailable (deny by default).
   */
  id?: string;
  work_date: string;
  minutes: number;
  entry_state: WorkLeaveTimesheetEntryState | string;
  observation_ids: string[];
  leave_request_id: string | null;
}

export interface WorkLeavePrepareTimesheetInput {
  staff_id: string;
  period_start: string;
  period_end: string;
}

/**
 * `entries` is present only on first creation. A replay of the same intent
 * answers `{ id, current_version }` (the timesheet's current version).
 */
export interface WorkLeavePreparedTimesheet {
  id: string;
  current_version: number;
  state?: string;
  entries?: WorkLeaveTimesheetEntry[];
}

export interface WorkLeaveApproveTimesheetInput {
  expected_version: number;
  reviewed_entry_ids: string[];
  reason?: string;
}

export interface WorkLeaveCorrectionEntryInput {
  work_date: string;
  minutes: number;
  observation_ids: string[];
  leave_request_id?: string;
}

export interface WorkLeaveCorrectTimesheetInput {
  expected_version: number;
  reason: string;
  entries: WorkLeaveCorrectionEntryInput[];
}

export interface WorkLeaveTimesheetDecision {
  id: string;
  version: number;
  state: string;
  corrects_version_id?: string;
}

/** A fresh client intent (also used as the Idempotency-Key). */
export function newWorkLeaveIntentId(): string {
  return crypto.randomUUID();
}

/**
 * POST a feature-43 mutation with `intent_id` in the body and the same value
 * in the `Idempotency-Key` header. Callers keep the intent while the body is
 * unchanged so a retry after a lost response replays the committed result.
 */
export async function postWorkLeaveIntent<T>(
  path: string,
  body: object,
  intentId: string,
): Promise<T> {
  const { data } = await backendApi.post<T>(
    path,
    { ...body, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/** POST /staff/timesheets: derive a PREPARED draft from observations and leave. */
export function prepareTimesheet(
  input: WorkLeavePrepareTimesheetInput,
  intentId: string,
): Promise<WorkLeavePreparedTimesheet> {
  return postWorkLeaveIntent<WorkLeavePreparedTimesheet>('/staff/timesheets', input, intentId);
}

/** POST /staff/timesheets/:id/approve: human approval as a new version (CAS on expected_version). */
export function approveTimesheet(
  timesheetId: string,
  input: WorkLeaveApproveTimesheetInput,
  intentId: string,
): Promise<WorkLeaveTimesheetDecision> {
  const body: WorkLeaveApproveTimesheetInput = {
    expected_version: input.expected_version,
    reviewed_entry_ids: input.reviewed_entry_ids,
  };
  if (input.reason && input.reason.trim()) body.reason = input.reason.trim();
  return postWorkLeaveIntent<WorkLeaveTimesheetDecision>(
    `/staff/timesheets/${encodeURIComponent(timesheetId)}/approve`,
    body,
    intentId,
  );
}

/** POST /staff/timesheets/:id/corrections: human correction as a new linked version. */
export function correctTimesheet(
  timesheetId: string,
  input: WorkLeaveCorrectTimesheetInput,
  intentId: string,
): Promise<WorkLeaveTimesheetDecision> {
  const entries = input.entries.map((e) => {
    const entry: WorkLeaveCorrectionEntryInput = {
      work_date: e.work_date,
      minutes: e.minutes,
      observation_ids: e.observation_ids,
    };
    if (e.leave_request_id) entry.leave_request_id = e.leave_request_id;
    return entry;
  });
  return postWorkLeaveIntent<WorkLeaveTimesheetDecision>(
    `/staff/timesheets/${encodeURIComponent(timesheetId)}/corrections`,
    { expected_version: input.expected_version, reason: input.reason.trim(), entries },
    intentId,
  );
}

/** True when this entry needs explicit review before approval. */
export function entryNeedsReview(entry: Pick<WorkLeaveTimesheetEntry, 'entry_state'>): boolean {
  return (WORK_LEAVE_REVIEW_STATES as readonly string[]).includes(entry.entry_state);
}
