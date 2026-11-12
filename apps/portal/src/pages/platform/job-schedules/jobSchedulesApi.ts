/**
 * Feature 95 US-95.2: typed client for the platform-operator schedule
 * control plane (`/platform/job-schedules`).
 *
 * OpenAPI regeneration is PENDING: backend/openapi.json and
 * @brightpath/shared do not yet carry these operations, so the wire shapes
 * below mirror backend/src/queues/dto/workflow-files-offline-jobs.dto.ts by
 * hand. Replace them with the generated types once `swagger:export` and the
 * shared projection are regenerated; do not edit generated files by hand.
 */
import { backendApi } from "@/lib/api/backendApi";

export const SCHEDULE_PAGE_SIZE = 25; // backend max is 100
export const STALE_VERSION_CODE = "SCHEDULE.POLICY.STALE_VERSION";
export const INVALID_TIMEZONE_CODE = "SCHEDULE.POLICY.INVALID_TIMEZONE";

export type GapRule = "shift_forward" | "skip";
export type RepeatedHourRule = "first" | "second";
export type MisfireRule = "skip_and_record" | "catch_up_one";
export type OverlapRule = "forbid" | "allow";
export type FairnessRule = "none" | "tenant_share";

/** WorkflowJobsSchedulePolicyResponseDto (dates arrive as ISO strings). */
export interface SchedulePolicy {
  policy_key: string;
  version: number;
  timezone: string;
  calendar_ref: string | null;
  local_times: string[];
  weekdays: number[];
  gap_rule: string;
  repeated_hour_rule: string;
  misfire_rule: string;
  misfire_grace_seconds: number;
  overlap_rule: string;
  max_work: number;
  fairness_rule: string;
  tenant_share_percent: number | null;
  starvation_bound_seconds: number | null;
  enabled: boolean;
  effective_at: string;
  reason: string;
  last_run_at: string | null;
  last_run_status: string | null;
}

/** WorkflowJobsSchedulePageDto. */
export interface SchedulePage {
  items: SchedulePolicy[];
  next_cursor: string | null;
}

/** Policy fields of WorkflowJobsCreateScheduleVersionDto (without intent/base/reason). */
export interface SchedulePolicyFields {
  timezone: string;
  calendar_ref?: string;
  local_times: string[];
  weekdays: number[];
  gap_rule: GapRule;
  repeated_hour_rule: RepeatedHourRule;
  misfire_rule: MisfireRule;
  misfire_grace_seconds: number;
  overlap_rule: OverlapRule;
  max_work: number;
  fairness_rule: FairnessRule;
  tenant_share_percent?: number;
  starvation_bound_seconds?: number;
  target_queue?: string;
  target_job_name?: string;
  enabled: boolean;
  effective_at?: string;
}

export interface CreateScheduleVersionBody extends SchedulePolicyFields {
  intent_id: string;
  base_version: number;
  reason: string;
}

export interface DisableScheduleBody {
  intent_id: string;
  base_version: number;
  reason: string;
}

const BASE = "/platform/job-schedules";

export async function listJobSchedules(after?: string): Promise<SchedulePage> {
  const params: Record<string, string | number> = { limit: SCHEDULE_PAGE_SIZE };
  if (after) params.after = after;
  const { data } = await backendApi.get<SchedulePage>(BASE, { params });
  return { items: data?.items ?? [], next_cursor: data?.next_cursor ?? null };
}

export async function createJobScheduleVersion(
  policyKey: string,
  body: CreateScheduleVersionBody,
): Promise<SchedulePolicy> {
  const { data } = await backendApi.post<SchedulePolicy>(
    `${BASE}/${encodeURIComponent(policyKey)}/versions`,
    body,
    { headers: { "Idempotency-Key": body.intent_id } },
  );
  return data;
}

export async function disableJobSchedule(
  policyKey: string,
  body: DisableScheduleBody,
): Promise<SchedulePolicy> {
  const { data } = await backendApi.post<SchedulePolicy>(
    `${BASE}/${encodeURIComponent(policyKey)}/disable`,
    body,
    { headers: { "Idempotency-Key": body.intent_id } },
  );
  return data;
}

export type ScheduleErrorKind = "denied" | "conflict" | "invalid_timezone" | "other";

interface ErrorLike {
  response?: { status?: number; data?: unknown };
}

function envelopeCode(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const nested = (data as { error?: { code?: unknown } }).error;
  if (nested && typeof nested.code === "string") return nested.code;
  const top = (data as { code?: unknown }).code;
  return typeof top === "string" ? top : undefined;
}

/** Clients discriminate by registered code; 401/403 is the denied state. */
export function classifyScheduleError(error: unknown): ScheduleErrorKind {
  const response = (error as ErrorLike | null)?.response;
  const code = envelopeCode(response?.data);
  if (code === STALE_VERSION_CODE) return "conflict";
  if (code === INVALID_TIMEZONE_CODE) return "invalid_timezone";
  if (response?.status === 401 || response?.status === 403) return "denied";
  return "other";
}

export function newIntentId(): string {
  return globalThis.crypto.randomUUID();
}
