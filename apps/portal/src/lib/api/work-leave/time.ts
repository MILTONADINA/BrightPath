/**
 * Feature 43 (BPA-WORK-AND-LEAVE) time evidence client: FR-004, FR-005,
 * FR-008, FR-009, US-43.3, US-43.5.
 *
 * Backend: backend/src/staff/work-leave/work-leave-time.controller.ts with
 * work-leave-time.helper.ts and work-leave-capture.helper.ts (paths relative
 * to /api/v1). Every call goes through the NestJS backend (`backendApi`).
 *
 * Rules kept here:
 * - Observed time is evidence, never attendance: a scheduled day without an
 *   accepted observation is TIME_EVIDENCE_UNRESOLVED, never "absent".
 * - The manual entry body carries exactly the DTO fields. Who entered it is
 *   derived by the server from the session (`entered_by`), never sent.
 * - A correction is a new observation linked by `corrects_id`; the original is
 *   never edited and stays visible.
 * - There is no capture-capability write operation; the settings read is the
 *   only capture call. No location or biometric datum is ever collected here.
 * - Mutations carry `intent_id` plus the same `Idempotency-Key` header.
 */
import { backendApi } from '@/lib/api/backendApi';
import { postWorkLeaveIntent } from '@/lib/api/work-leave/timesheets';

export { newWorkLeaveIntentId } from '@/lib/api/work-leave/timesheets';

/** Closed observation sources (OBSERVATION_SOURCES in the backend policy helper). */
export const WORK_LEAVE_CAPTURE_CHANNELS = ['MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC'] as const;
export type WorkLeaveCaptureChannel = (typeof WORK_LEAVE_CAPTURE_CHANNELS)[number];

/** Channels that stay off without a separate impact assessment and accessible alternative. */
export const WORK_LEAVE_HIGH_RISK_CHANNELS: readonly WorkLeaveCaptureChannel[] = ['LOCATION', 'BIOMETRIC'];

/** Day states from classifyDay (graph-work-and-leave-policy-helper.ts). There is no ABSENT state. */
export type WorkLeaveDayState = 'NOT_SCHEDULED' | 'OBSERVED' | 'DISPUTED' | 'LEAVE' | 'TIME_EVIDENCE_UNRESOLVED';

export type WorkLeaveClockDirection = 'IN' | 'OUT';

/** One observation as projected by projectObservation (record_kind OBSERVED). */
export interface WorkLeaveObservation {
  id: string;
  staff_id: string;
  source: WorkLeaveCaptureChannel | string;
  direction: WorkLeaveClockDirection | string;
  observed_at: string;
  work_date: string;
  uncertainty_seconds: number;
  state: string;
  corrects_id: string | null;
  entered_by: string;
  entry_reason: string | null;
  device_skew_ms: number | null;
  recorded_at: string;
  record_kind: 'OBSERVED';
}

export interface WorkLeaveDay {
  date: string;
  scheduled: boolean;
  state: WorkLeaveDayState | string;
  observations: WorkLeaveObservation[];
}

export interface WorkLeaveDaysView {
  staff_id: string;
  days: WorkLeaveDay[];
}

export interface WorkLeaveDaysQuery {
  staff_id: string;
  from: string;
  to: string;
}

/** Body of POST /staff/time-observations/manual (WorkLeaveManualObservationDto), minus intent_id. */
export interface WorkLeaveManualEntryInput {
  staff_id: string;
  direction: WorkLeaveClockDirection;
  work_date: string;
  observed_at: string;
  uncertainty_seconds: number;
  entry_reason: string;
  corrects_id?: string;
}

export interface WorkLeaveCaptureChannelSetting {
  channel: WorkLeaveCaptureChannel | string;
  enabled: boolean;
  requires: string | null;
}

export interface WorkLeaveCaptureCapabilities {
  organization_id: string;
  channels: WorkLeaveCaptureChannelSetting[];
}

/** Server bounds (WorkLeaveDayQueryDto / readDays): a range spans at most 31 days. */
export const WORK_LEAVE_DAY_RANGE_MAX_SPAN_DAYS = 30;
/** Server bound on uncertainty_seconds (WorkLeaveManualObservationDto). */
export const WORK_LEAVE_UNCERTAINTY_MAX_SECONDS = 86_400;
/** Server bound on entry_reason length. */
export const WORK_LEAVE_ENTRY_REASON_MAX = 300;

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** GET /staff/time-observations/days: scheduled, observed and leave per day (bounded server-side). */
export async function getWorkLeaveDays(query: WorkLeaveDaysQuery): Promise<WorkLeaveDaysView> {
  const { data } = await backendApi.get<WorkLeaveDaysView>('/staff/time-observations/days', {
    params: { staff_id: query.staff_id, from: query.from, to: query.to },
  });
  return {
    staff_id: data?.staff_id ?? query.staff_id,
    days: asArray<WorkLeaveDay>(data?.days).map((day) => ({
      ...day,
      observations: asArray<WorkLeaveObservation>(day?.observations),
    })),
  };
}

/** POST /staff/time-observations/manual: a manual entry or a linked correction (FR-005). */
export function recordWorkLeaveManualEntry(
  input: WorkLeaveManualEntryInput,
  intentId: string,
): Promise<WorkLeaveObservation> {
  const body: WorkLeaveManualEntryInput = {
    staff_id: input.staff_id,
    direction: input.direction,
    work_date: input.work_date,
    observed_at: input.observed_at,
    uncertainty_seconds: input.uncertainty_seconds,
    entry_reason: input.entry_reason.trim(),
  };
  if (input.corrects_id) body.corrects_id = input.corrects_id;
  return postWorkLeaveIntent<WorkLeaveObservation>('/staff/time-observations/manual', body, intentId);
}

/** GET /staff/capture-capabilities/:organizationId: effective channel settings (default off). */
export async function getWorkLeaveCaptureCapabilities(organizationId: string): Promise<WorkLeaveCaptureCapabilities> {
  const { data } = await backendApi.get<WorkLeaveCaptureCapabilities>(
    `/staff/capture-capabilities/${encodeURIComponent(organizationId)}`,
  );
  return {
    organization_id: data?.organization_id ?? organizationId,
    channels: asArray<WorkLeaveCaptureChannelSetting>(data?.channels),
  };
}

/**
 * True only when the capabilities read reports MANUAL as enabled. Anything
 * else (no read, a failed read, a missing row) keeps manual entry hidden.
 */
export function manualEntryAvailable(capabilities: WorkLeaveCaptureCapabilities | null): boolean {
  return !!capabilities?.channels.some((c) => c.channel === 'MANUAL' && c.enabled === true);
}

/**
 * Correction chains per day: each original followed by its corrections in
 * order. The latest version is the one a new correction must link to.
 */
export function correctionChains(observations: readonly WorkLeaveObservation[]): WorkLeaveObservation[][] {
  const byCorrects = new Map<string, WorkLeaveObservation>();
  for (const o of observations) if (o.corrects_id) byCorrects.set(o.corrects_id, o);
  const ids = new Set(observations.map((o) => o.id));
  const roots = observations.filter((o) => !o.corrects_id || !ids.has(o.corrects_id));
  return roots.map((root) => {
    const chain = [root];
    const seen = new Set([root.id]);
    let next = byCorrects.get(root.id);
    while (next && !seen.has(next.id)) {
      chain.push(next);
      seen.add(next.id);
      next = byCorrects.get(next.id);
    }
    return chain;
  });
}

/** True when a calendar range is valid for the day view (at most 31 days, from <= to). */
export function workLeaveDayRangeValid(from: string, to: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return false;
  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  return Number.isFinite(span) && span >= 0 && span <= WORK_LEAVE_DAY_RANGE_MAX_SPAN_DAYS;
}
