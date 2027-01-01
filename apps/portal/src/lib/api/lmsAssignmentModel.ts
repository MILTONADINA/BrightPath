/**
 * Feature 65 (LMS assignment model) - typed backend calls.
 *
 * Every call goes through the NestJS backend (never Supabase). Effectful calls send the
 * `Idempotency-Key` header (also `intent_id` for non-draft DTOs), so a retry of the
 * same user intent is answered from the stored result. Scores and weights are decimal
 * STRINGS on the wire, never JSON numbers. Lists are keyset pages (limit at most 100).
 */
import { backendApi } from "@/lib/api/backendApi";

export const LMS_MODEL_PAGE_MAX = 100;

export type LmsSubmissionFormat = "text_entry" | "external_link" | "file_upload" | "online_quiz";

/** Exactly one approved anchor: a course offering, or one class plus subject pair. */
export type LmsAssignmentAnchorInput =
  | { kind: "course_offering"; course_offering_id: string }
  | { kind: "class_subject"; class_id: string; subject_id: string };

export interface LmsModelAssignment {
  id: string;
  course_offering_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  organization_id: string | null;
  title: string;
  description: string;
  instructions: string | null;
  anchor_kind: string;
  assignment_version: number;
  lifecycle_state: string;
  policy_version: number | null;
  submission_format: string | null;
  created_at: string;
  updated_at: string;
}

/** The policy inputs bound at publication. Decimals are strings. */
export interface LmsPolicyInputs {
  max_score?: string;
  score_unit?: string;
  score_precision?: number;
  due_local?: string;
  component_ref?: string;
  component_weight?: string;
  text_max_chars?: number;
  attempts_allowed?: number;
  accommodation_rule_ref?: string;
  extension_rule_ref?: string;
  lateness_rule_ref?: string;
  correction_rule_ref?: string;
  appeal_rule_ref?: string;
}

export interface LmsPolicyVersion extends Required<Omit<LmsPolicyInputs, "component_ref" | "component_weight" | "text_max_chars">> {
  id: string;
  assignment_id: string;
  version: number;
  kind: string;
  supersedes_version: number | null;
  reason: string | null;
  due_instant: string;
  tz_name: string;
  tz_calendar_version: string;
  component_ref: string | null;
  component_weight: string | null;
  text_max_chars: number | null;
  submission_format: string;
  created_at: string;
}

export interface LmsPublishResult {
  assignment: LmsModelAssignment;
  policy: LmsPolicyVersion;
}

export type LmsAttemptState = "draft" | "submitted" | "withdrawn" | "superseded" | "corrected";

export interface LmsAttemptVersion {
  id: string;
  attempt_id: string;
  version_no: number;
  state: string;
  payload_type: string | null;
  text_content: string | null;
  link_url: string | null;
  file_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface LmsReceipt {
  id: string;
  attempt_version_id: string;
  /** Canonical server receipt instant (ISO, UTC). */
  received_at: string;
  /** School-local wall-clock value of the receipt instant. */
  local_value: string;
  tz_name: string;
  tz_calendar_version: string;
  /** Device capture time, retained beside (never instead of) the receipt instant. */
  client_captured_at: string | null;
  policy_version: number;
  assignment_version: number;
}

export interface LmsLatenessFact {
  id: string;
  receipt_id: string;
  policy_version: number;
  deadline_instant: string;
  extension_version: number;
  is_late: boolean;
  late_by_seconds: number;
  derived_at: string;
}

export interface LmsConsequence {
  id: string;
  lateness_fact_id: string;
  decision: "none" | "deduction" | string;
  deduction_points: string | null;
  reason: string;
  decided_at: string;
}

export interface LmsKeysetPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface LmsCreateDraftInput {
  anchor: LmsAssignmentAnchorInput;
  title: string;
  description: string;
  instructions?: string;
  submission_format?: LmsSubmissionFormat;
}

export interface LmsPublishInput extends LmsPolicyInputs {
  intent_id: string;
  base_version: number;
  submission_format?: LmsSubmissionFormat;
}

export interface LmsExtensionInput extends LmsPolicyInputs {
  intent_id: string;
  base_version: number;
  kind: "extension" | "correction";
  reason: string;
}

export interface LmsConsequenceInput {
  intent_id: string;
  decision: "none" | "deduction";
  deduction_points?: string;
  reason: string;
}

export interface LmsPageParams {
  cursor?: string | null;
  limit?: number;
}

const idem = (intentId: string) => ({ headers: { "Idempotency-Key": intentId } });

const pageParams = ({ cursor, limit }: LmsPageParams) => ({
  limit: Math.min(Math.max(1, Math.trunc(limit ?? 25)), LMS_MODEL_PAGE_MAX),
  ...(cursor ? { cursor } : {}),
});

/** Anchor fields only; the server derives tenant, school, creator and version. */
function anchorBody(anchor: LmsAssignmentAnchorInput) {
  return anchor.kind === "course_offering"
    ? { course_offering_id: anchor.course_offering_id }
    : { class_id: anchor.class_id, subject_id: anchor.subject_id };
}

export async function createLmsDraftAssignment(input: LmsCreateDraftInput, intentId: string): Promise<LmsModelAssignment> {
  const { anchor, ...rest } = input;
  const { data } = await backendApi.post<LmsModelAssignment>("/lms/assignments", { ...anchorBody(anchor), ...rest }, idem(intentId));
  return data;
}

export async function updateLmsDraftAssignment(
  id: string,
  input: Partial<Omit<LmsCreateDraftInput, "anchor">> & { base_version: number },
  intentId: string,
): Promise<LmsModelAssignment> {
  const { data } = await backendApi.patch<LmsModelAssignment>(`/lms/assignments/${encodeURIComponent(id)}`, input, idem(intentId));
  return data;
}

export async function publishLmsAssignment(id: string, input: LmsPublishInput): Promise<LmsPublishResult> {
  const { data } = await backendApi.post<LmsPublishResult>(`/lms/assignments/${encodeURIComponent(id)}/publish`, input, idem(input.intent_id));
  return data;
}

export async function requestLmsAssignmentExtension(id: string, input: LmsExtensionInput): Promise<LmsPublishResult> {
  const { data } = await backendApi.post<LmsPublishResult>(`/lms/assignments/${encodeURIComponent(id)}/extensions`, input, idem(input.intent_id));
  return data;
}

export async function fetchLmsAttemptVersions(
  assignmentId: string,
  attemptId: string,
  page: LmsPageParams = {},
): Promise<LmsKeysetPage<LmsAttemptVersion>> {
  const response = await backendApi.get<LmsAttemptVersion[]>(
    `/lms/assignments/${encodeURIComponent(assignmentId)}/attempts/${encodeURIComponent(attemptId)}/versions`,
    { params: pageParams(page) },
  );
  return toPage(response);
}

export async function fetchLmsLatenessFacts(assignmentId: string, page: LmsPageParams = {}): Promise<LmsKeysetPage<LmsLatenessFact>> {
  const response = await backendApi.get<LmsLatenessFact[]>(`/lms/assignments/${encodeURIComponent(assignmentId)}/lateness`, {
    params: pageParams(page),
  });
  return toPage(response);
}

export async function decideLmsLatenessConsequence(
  assignmentId: string,
  factId: string,
  input: LmsConsequenceInput,
): Promise<LmsConsequence> {
  const { data } = await backendApi.post<LmsConsequence>(
    `/lms/assignments/${encodeURIComponent(assignmentId)}/lateness/${encodeURIComponent(factId)}/consequence`,
    input,
    idem(input.intent_id),
  );
  return data;
}

/**
 * The shared client unwraps `{ success, data, meta }` into `data` + `meta`; a body that
 * already is `{ data, meta }` is accepted as is. A missing meta is a closed final page.
 */
function toPage<T>(response: { data: unknown; meta?: unknown }): LmsKeysetPage<T> {
  const body = response.data as T[] | LmsKeysetPage<T>;
  if (Array.isArray(body)) {
    const meta = response.meta as LmsKeysetPage<T>["meta"] | undefined;
    return { data: body, meta: meta ?? { limit: body.length, hasMore: false, nextCursor: null } };
  }
  return body;
}
