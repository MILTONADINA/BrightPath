/**
 * Academic decisions API (feature 90: FR-021, FR-023, FR-025, FR-028; US-90.11..13).
 *
 * Standing and recognition are reasoned, versioned decisions recorded through the
 * NestJS backend. Nothing here reads or derives anything from a GPA (BR-07, BR-08):
 * the client never computes a standing code or an honour label. Every write carries a
 * body `intent_id` and the same value as the `Idempotency-Key` header, so a retry of
 * the same dialog submission replays instead of duplicating the decision.
 *
 * Business data goes only through `backendApi`; never Supabase (CLAUDE.md rule 3).
 */
import axios from 'axios';
import { backendApi } from './backendApi';

// ---------------------------------------------------------------------------
// Vocabulary (mirrors backend/src/grades/academic-standing-decision.helper.ts,
// award-projection.helper.ts and recognition-disclosure.helper.ts)
// ---------------------------------------------------------------------------

export const STANDING_CODES = [
  'good_standing',
  'reduced_load',
  'probation',
  'support_action',
  'discontinuation',
] as const;
export type StandingCode = (typeof STANDING_CODES)[number];

export type AppealOutcome = 'upheld' | 'overturned';

export type RecognitionWithheldReason =
  | 'no_approved_award'
  | 'consent_not_granted'
  | 'disclosure_not_authorized'
  | 'policy_not_configured';

/** GET /grades/students/:id/standing: the minimum projection of the latest decision. */
export interface StandingProjection {
  student_id: string;
  academic_standing: string;
  decision_id: string;
  effective_at: string;
}

/** POST /grades/standing/decisions response: the immutable decision row. */
export interface StandingDecision {
  id: string;
  student_id: string;
  decision_no: number;
  standing_code: string;
  programme_rule_ref: string;
  evidence_ref: string;
  reason: string;
  notice_issued_at: string;
  appeal_deadline: string;
  decided_by: string;
  decided_at: string;
}

/** Appeal rows: kind 'filed' (an appeal) or 'outcome' (its immutable outcome). */
export interface StandingAppealRecord {
  id: string;
  student_id: string;
  decision_id: string;
  kind: string;
  appeal_id: string | null;
  filed_after_deadline: boolean;
  deadline_exception_reason: string | null;
  outcome: string | null;
  reason: string | null;
  actor_id: string;
  recorded_at: string;
}

/** GET /grades/students/:id/award-projections row. */
export interface AwardProjection {
  id: string;
  student_id: string;
  award_code: string;
  projection_no: number;
  rule_version_no: number;
  decision_id: string;
  outcome: 'recognised' | 'withheld' | string;
  withheld_reason: RecognitionWithheldReason | string | null;
  audience: string;
  published: boolean;
  created_at: string;
}

/** GET /grades/transcript-requests/:id/recognition-fields response. */
export interface RecognitionFields {
  published: string[];
  withheld: Array<{ award_code: string; reason: RecognitionWithheldReason | string }>;
  issuer_id: string;
  schema_version: number | null;
}

export interface StandingDecisionInput {
  student_id: string;
  standing_code: StandingCode;
  programme_rule_ref: string;
  evidence_ref: string;
  reason: string;
  notice_issued_at: string;
  appeal_deadline: string;
}

// ---------------------------------------------------------------------------
// Error classification: clients discriminate by code, never by status alone
// (features/README.md convention), but status is the fallback for the shell.
// ---------------------------------------------------------------------------

export type DecisionErrorKind =
  | 'denied'
  | 'conflict'
  | 'not_found'
  | 'invalid'
  | 'offline'
  | 'disabled'
  | 'error';

export interface ClassifiedDecisionError {
  kind: DecisionErrorKind;
  code: string | null;
  message: string | null;
}

export function errorCodeOf(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data as
    | { code?: unknown; error?: { code?: unknown } }
    | undefined;
  const code = data?.error?.code ?? data?.code;
  return typeof code === 'string' ? code : null;
}

function errorMessageOf(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data as
    | { message?: unknown; error?: { message?: unknown } }
    | undefined;
  const message = data?.error?.message ?? data?.message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return message.filter((m) => typeof m === 'string').join('; ');
  return null;
}

export function classifyDecisionError(error: unknown): ClassifiedDecisionError {
  const code = errorCodeOf(error);
  const message = errorMessageOf(error);
  if (!axios.isAxiosError(error)) return { kind: 'error', code, message };
  if (!error.response) return { kind: 'offline', code, message };
  const status = error.response.status;
  if (code === 'RELEASE.OPERATION.DISABLED' || code === 'RELEASE_AUTHORITY_UNAVAILABLE' ||
      code === 'RELEASE.AUTHORITY.UNAVAILABLE') {
    return { kind: 'disabled', code, message };
  }
  if (status === 401 || status === 403) return { kind: 'denied', code, message };
  if (status === 409) return { kind: 'conflict', code, message };
  if (status === 404) return { kind: 'not_found', code, message };
  if (status === 400 || status === 422) return { kind: 'invalid', code, message };
  return { kind: 'error', code, message };
}

function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

function idempotent(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

// ---------------------------------------------------------------------------
// Standing (FR-023 / US-90.12) and appeals (FR-028)
// ---------------------------------------------------------------------------

/** Latest standing decision projection, or null when no decision exists (never GPA-derived). */
export async function fetchStudentStanding(
  studentId: string,
): Promise<StandingProjection | null> {
  try {
    const { data } = await backendApi.get<StandingProjection>(
      `/grades/students/${encodeURIComponent(studentId)}/standing`,
    );
    return data;
  } catch (error) {
    if (isNotFound(error) && errorCodeOf(error) === 'STANDING.DECISION.NONE') return null;
    throw error;
  }
}

export async function recordStandingDecision(
  input: StandingDecisionInput,
  intentId: string,
): Promise<StandingDecision> {
  const { data } = await backendApi.post<StandingDecision>(
    '/grades/standing/decisions',
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}

/** Staff-recorded appeal filing. Learner/guardian self-filing stays disabled (LB-08). */
export async function fileStandingAppeal(
  decisionId: string,
  input: { deadline_exception_reason?: string },
  intentId: string,
): Promise<StandingAppealRecord> {
  const body: Record<string, string> = { intent_id: intentId };
  const exception = input.deadline_exception_reason?.trim();
  if (exception) body.deadline_exception_reason = exception;
  const { data } = await backendApi.post<StandingAppealRecord>(
    `/grades/standing/decisions/${encodeURIComponent(decisionId)}/appeals`,
    body,
    idempotent(intentId),
  );
  return data;
}

export async function decideStandingAppeal(
  appealId: string,
  input: { outcome: AppealOutcome; reason: string },
  intentId: string,
): Promise<StandingAppealRecord> {
  const { data } = await backendApi.post<StandingAppealRecord>(
    `/grades/standing/appeals/${encodeURIComponent(appealId)}/outcome`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}

// ---------------------------------------------------------------------------
// Recognition (FR-021 / FR-025 / US-90.11 / US-90.13)
// ---------------------------------------------------------------------------

/** The learner's award projections (newest first, at most 100); [] when none exist. */
export async function fetchAwardProjections(studentId: string): Promise<AwardProjection[]> {
  try {
    const { data } = await backendApi.get<AwardProjection[]>(
      `/grades/students/${encodeURIComponent(studentId)}/award-projections`,
    );
    return Array.isArray(data) ? data.slice(0, 100) : [];
  } catch (error) {
    if (isNotFound(error) && errorCodeOf(error) === 'AWARD.PROJECTION.NONE') return [];
    throw error;
  }
}

/**
 * Ask the backend to derive a projection from the learner's award decision under the
 * versioned rule. The backend decides recognised vs withheld; the client never does.
 */
export async function deriveAwardProjection(
  input: { student_id: string; award_code: string },
  intentId: string,
): Promise<AwardProjection> {
  const { data } = await backendApi.post<AwardProjection>(
    '/grades/award-projections',
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}

export async function fetchRecognitionFields(
  transcriptRequestId: string,
  issuerId: string,
): Promise<RecognitionFields> {
  const { data } = await backendApi.get<RecognitionFields>(
    `/grades/transcript-requests/${encodeURIComponent(transcriptRequestId)}/recognition-fields`,
    { params: { issuer_id: issuerId } },
  );
  return {
    published: Array.isArray(data?.published) ? data.published : [],
    withheld: Array.isArray(data?.withheld) ? data.withheld : [],
    issuer_id: data?.issuer_id ?? issuerId,
    schema_version: data?.schema_version ?? null,
  };
}

/**
 * A projection is shown as published only when the backend says so AND its outcome is
 * 'recognised'. Any other combination is treated as withheld (deny by default).
 */
export function isProjectionPublished(projection: AwardProjection): boolean {
  return projection.published === true && projection.outcome === 'recognised';
}
