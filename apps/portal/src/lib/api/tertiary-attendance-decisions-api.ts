/**
 * Feature 86 (tertiary attendance decisions) portal client.
 *
 * Typed wrappers over the NestJS backend only (no Supabase). Every effectful
 * call carries an `Idempotency-Key` header and the same value as body
 * `intent_id`; a caller retries a failed submission with the SAME key.
 * Errors are discriminated by the envelope `code`, never by HTTP status.
 * The portal never computes eligibility: it renders the backend's state.
 */
import { backendApi } from './backendApi';

export const TERTIARY_ELIGIBILITY_STATES = [
  'ELIGIBLE',
  'INELIGIBLE',
  'PENDING',
  'UNDER_REVIEW',
  'APPEALED',
  'OVERRIDDEN',
] as const;
export type TertiaryEligibilityState = (typeof TERTIARY_ELIGIBILITY_STATES)[number];

export const TERTIARY_DECISION_KINDS = ['DECISION', 'OVERRIDE', 'CORRECTION'] as const;
export type TertiaryDecisionKind = (typeof TERTIARY_DECISION_KINDS)[number];

export interface TertiaryProjection {
  learner_id: string;
  cohort_id: string;
  status_counts: Record<string, number>;
  denominator: number;
  is_complete: boolean;
  projection_version: string;
  signal: 'policy_missing' | null;
}

export interface TertiaryEligibilityDecision {
  id: string;
  learner_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  projection_version: string;
  numerator: number | null;
  denominator: number;
  version_no: number;
  state: TertiaryEligibilityState;
  kind: TertiaryDecisionKind;
  reason: string;
  notice_reference: string | null;
  appeal_window_ends: string | null;
  override_expires: string | null;
  supersedes_id: string | null;
  decided_by: string;
  created_at: string;
}

export interface TertiaryPageMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface TertiaryHistoryPage {
  data: TertiaryEligibilityDecision[];
  meta: TertiaryPageMeta;
}

export type TertiaryExamEligibilitySource =
  | 'decision'
  | 'not_required'
  | 'policy_missing'
  | 'no_decision'
  | 'exception';

export interface TertiaryExamEligibility {
  exam_ref: string;
  exam_version: number;
  learner_id: string;
  state: TertiaryEligibilityState;
  source: TertiaryExamEligibilitySource;
  decision_id: string | null;
  exception_id: string | null;
}

export interface TertiaryLatePolicy {
  session_policy_id: string;
  version_no: number;
  late_semantics_active: boolean;
  grace_interval_minutes: number | null;
  late_state_meaning: string | null;
  aggregate_consequence: string | null;
  supersedes_id: string | null;
}

export interface TertiaryRecordDecisionInput {
  learner_id: string;
  cohort_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  projection_version: string;
  base_version: number;
  state: TertiaryEligibilityState;
  kind: TertiaryDecisionKind;
  reason: string;
  notice_reference?: string;
  appeal_window_ends?: string;
  override_expires?: string;
  supersedes_id?: string;
}

export type TertiaryConfigureLatePolicyInput =
  | { base_version: number; remove: true }
  | {
      base_version: number;
      remove: false;
      grace_interval_minutes: number;
      late_state_meaning: string;
      aggregate_consequence?: string;
    };

/** Keyset page limit: default 25, never above 100 (API_DESIGN_SPEC). */
export const TERTIARY_PAGE_LIMIT_MAX = 100;
export function clampTertiaryLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit) || limit < 1) return 25;
  return Math.min(Math.floor(limit), TERTIARY_PAGE_LIMIT_MAX);
}

/** A fresh idempotency key; callers keep it until the attempt succeeds. */
export function newTertiaryIntentId(): string {
  return crypto.randomUUID();
}

const enc = encodeURIComponent;

export async function fetchTertiaryProjection(params: {
  learnerId: string;
  cohortId: string;
}): Promise<TertiaryProjection> {
  const { data } = await backendApi.get<TertiaryProjection>('/tertiary/attendance/projections', {
    params: { learner_id: params.learnerId, cohort_id: params.cohortId },
  });
  return data;
}

export async function recordTertiaryEligibilityDecision(
  intentId: string,
  input: TertiaryRecordDecisionInput,
): Promise<TertiaryEligibilityDecision> {
  const { data } = await backendApi.post<TertiaryEligibilityDecision>(
    '/tertiary/attendance/eligibility-decisions',
    { ...input, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

export async function fetchTertiaryDecisionHistory(
  decisionId: string,
  page: { limit?: number; cursor?: string | null } = {},
): Promise<TertiaryHistoryPage> {
  const { data } = await backendApi.get<TertiaryHistoryPage>(
    `/tertiary/attendance/eligibility-decisions/${enc(decisionId)}/history`,
    {
      params: {
        limit: clampTertiaryLimit(page.limit),
        ...(page.cursor ? { cursor: page.cursor } : {}),
      },
    },
  );
  return data;
}

export async function fetchTertiaryExamEligibility(params: {
  examRef: string;
  learnerId: string;
  examVersion: number;
  ruleId: string;
}): Promise<TertiaryExamEligibility> {
  const { data } = await backendApi.get<TertiaryExamEligibility>(
    `/tertiary/exams/${enc(params.examRef)}/eligibility`,
    {
      params: {
        learner_id: params.learnerId,
        exam_version: params.examVersion,
        rule_id: params.ruleId,
      },
    },
  );
  return data;
}

export async function fetchTertiaryLatePolicy(sessionPolicyId: string): Promise<TertiaryLatePolicy> {
  const { data } = await backendApi.get<TertiaryLatePolicy>(
    `/tertiary/attendance/policies/${enc(sessionPolicyId)}/late`,
  );
  return data;
}

export async function configureTertiaryLatePolicy(
  sessionPolicyId: string,
  intentId: string,
  input: TertiaryConfigureLatePolicyInput,
): Promise<TertiaryLatePolicy> {
  const { data } = await backendApi.put<TertiaryLatePolicy>(
    `/tertiary/attendance/policies/${enc(sessionPolicyId)}/late`,
    { ...input, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/* ----------------------------- error codes ----------------------------- */

export type TertiaryErrorKind =
  | 'disabled'
  | 'denied'
  | 'stale'
  | 'policy_missing'
  | 'pending_evidence'
  | 'state_conflict'
  | 'separation_of_duties'
  | 'exception_expired'
  | 'idempotency_conflict'
  | 'validation'
  | 'rate_limited'
  | 'network'
  | 'unknown';

export interface TertiaryClassifiedError {
  kind: TertiaryErrorKind;
  code: string | null;
  correlationId: string | null;
}

/** Envelope code -> kind. Status codes are deliberately never consulted. */
const CODE_KINDS: Readonly<Record<string, TertiaryErrorKind>> = {
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'TERTIARY_ATTENDANCE.OPERATION.DISABLED': 'disabled',
  'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED': 'denied',
  'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND': 'denied',
  NOT_AUTHORISED: 'denied',
  FORBIDDEN: 'denied',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'denied',
  NOT_FOUND: 'denied',
  UNAUTHORIZED: 'denied',
  'TERTIARY_ATTENDANCE.BASE.STALE': 'stale',
  'TERTIARY_ATTENDANCE.POLICY.MISSING': 'policy_missing',
  'TERTIARY_ATTENDANCE.EVIDENCE.PENDING': 'pending_evidence',
  'TERTIARY_ATTENDANCE.STATE.CONFLICT': 'state_conflict',
  'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED': 'separation_of_duties',
  'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED': 'exception_expired',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'idempotency_conflict',
  IDEMPOTENCY_CONFLICT: 'idempotency_conflict',
  VALIDATION_ERROR: 'validation',
  BAD_REQUEST: 'validation',
  TOO_MANY_REQUESTS: 'rate_limited',
  THROTTLED: 'rate_limited',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function envelopeCode(body: Record<string, unknown> | null): string | null {
  if (!body) return null;
  const nested = asRecord(body.error);
  const code = nested?.code ?? body.code;
  return typeof code === 'string' ? code : null;
}

function correlationOf(
  headers: Record<string, unknown> | null,
  body: Record<string, unknown> | null,
): string | null {
  const header = headers?.['x-request-id'] ?? headers?.['x-correlation-id'];
  if (typeof header === 'string' && header) return header;
  const details = asRecord(asRecord(body?.error)?.details);
  const fromBody = details?.requestId ?? asRecord(body?.meta)?.requestId;
  return typeof fromBody === 'string' && fromBody ? fromBody : null;
}

/** Classify any thrown value from the wrappers above by its envelope code. */
export function classifyTertiaryError(error: unknown): TertiaryClassifiedError {
  const err = asRecord(error);
  const response = asRecord(err?.response);
  if (!response) {
    return { kind: err && 'request' in err ? 'network' : 'unknown', code: null, correlationId: null };
  }
  const body = asRecord(response.data);
  const headers = asRecord(response.headers);
  const code = envelopeCode(body);
  const kind = (code && CODE_KINDS[code]) || 'unknown';
  return { kind, code, correlationId: correlationOf(headers, body) };
}
