/**
 * Feature 84 progression lane: staff WRITE operations (FR-008, FR-009, FR-017,
 * US-84.7, US-84.8). Every call goes through backendApi to the NestJS tertiary
 * routes; each mutation carries the Idempotency-Key header AND the same body
 * intent_id, so a retry after an ambiguous failure can never record twice.
 *
 * Body types mirror backend/src/tertiary/dto/tertiary-progression.dto.ts until
 * the integrator regenerates the shared contract projection. Nothing here
 * computes a standing, a duration or a consequence: the backend applies the
 * approved policy version and answers with what it recorded.
 */
import { backendApi } from '@/lib/api/backendApi';
import { isOutcomeUnknownStatus } from '@/lib/domain-persistence/save-outcome';

// ------------------------------------------------------------------ bodies

export type StandingKind = 'STANDING' | 'PROBATION';
export type ProgressionKind = StandingKind | 'DISCONTINUATION';

export interface StandingEvidenceBody {
  calculation_version: string;
  calculated_value: string;
  source_ref: string;
}

export interface ProgressionDecisionBody {
  organization_id: string;
  intent_id: string;
  learner_ref: string;
  learner_user_id?: string;
  kind: ProgressionKind;
  outcome_code: string;
  rule_version_id: string;
  evidence: StandingEvidenceBody;
  reason: string;
  supersedes_id?: string;
}

export interface DeferralDecisionBody {
  organization_id: string;
  intent_id: string;
  learner_ref: string;
  learner_user_id?: string;
  offering_id: string;
  policy_version_id: string;
  outcome: 'APPROVED' | 'REFUSED';
  effective_from: string;
  effective_to: string;
  requested_at: string;
  reason_text: string;
  evidence_ref?: string;
}

export interface ReinstatementBody {
  organization_id: string;
  intent_id: string;
  effective_from: string;
  satisfied_prerequisites: string[];
}

// ---------------------------------------------------------------- responses

export interface RecordedProgressionDecision {
  id: string;
  kind: string;
  outcome_code: string;
  version_no: number;
  supersedes_id: string | null;
  notice_ref: string;
  appeal_until: string;
  support_start: string | null;
  support_end: string | null;
  replayed: boolean;
}

export interface RecordedDeferral {
  id: string;
  kind: string;
  outcome: string;
  effective_from: string;
  effective_to: string | null;
  notice_ref: string;
  appeal_until: string;
  version_no: number;
  supersedes_id: string | null;
  replayed: boolean;
}

export interface PolicyVersion {
  id: string;
  policy_kind: string;
  version_no: number;
  status: string;
  body: Record<string, unknown>;
}

interface PolicyPage {
  data: PolicyVersion[];
  next_cursor: string | null;
}

// ------------------------------------------------------------------- calls

function post<T>(path: string, body: { intent_id: string }): Promise<T> {
  return backendApi
    .post<T>(path, body, { headers: { 'Idempotency-Key': body.intent_id } })
    .then((response) => response.data);
}

/** Standing or probation decision (tertiary.progression.decide). */
export function recordStandingDecision(body: ProgressionDecisionBody) {
  return post<RecordedProgressionDecision>('/tertiary/progression-decisions', body);
}

/** Discontinuation: its own route and its own authority (tertiary.progression.discontinue). */
export function recordDiscontinuation(body: ProgressionDecisionBody) {
  return post<RecordedProgressionDecision>(
    '/tertiary/progression-decisions/discontinuations',
    body,
  );
}

export function recordDeferral(body: DeferralDecisionBody) {
  return post<RecordedDeferral>('/tertiary/deferrals', body);
}

/** Reinstatement: the backend revalidates programme, prerequisites and rules. */
export function requestReinstatement(deferralId: string, body: ReinstatementBody) {
  return post<RecordedDeferral>(
    `/tertiary/deferrals/${encodeURIComponent(deferralId)}/reinstatement`,
    body,
  );
}

/**
 * Published policy versions of one kind. The route is held by the policy
 * publisher; a decision-maker without that grant gets a denial and the form
 * falls back to entering the exact version id (the backend still checks it).
 */
export async function fetchPolicyVersions(
  organizationId: string,
  policyKind: 'standing' | 'deferral',
): Promise<PolicyVersion[]> {
  const { data } = await backendApi.get<PolicyPage>('/tertiary/policies', {
    params: { organization_id: organizationId, policy_kind: policyKind, limit: 25 },
  });
  return data.data.filter((p) => p.status === 'published');
}

export const writeKeys = {
  policies: (org: string, kind: string) => ['tertiary-policies', org, kind] as const,
};

export function newIntentId(): string {
  return crypto.randomUUID();
}

// -------------------------------------------------------------- refusals

export interface Refusal {
  code: string | null;
  status: number | undefined;
  details: Record<string, unknown> | null;
}

export function readRefusal(error: unknown): Refusal {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)
    ?.response;
  const data = response?.data as
    | { error?: { code?: unknown; details?: unknown }; code?: unknown; details?: unknown }
    | undefined;
  const source = data?.error ?? data;
  const code = typeof source?.code === 'string' ? source.code : null;
  const details =
    typeof source?.details === 'object' && source.details !== null
      ? (source.details as Record<string, unknown>)
      : null;
  return { code, status: response?.status, details };
}

/** Refusals that block the form until the records are reloaded or another person acts. */
export const BLOCKING_CODES = new Set([
  'TERTIARY.REVIEWER.CONFLICT_OF_INTEREST',
  'TERTIARY.STATE.CONFLICT',
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
]);

const POLICY_LABEL: Record<string, string> = {
  standing: 'standing rule',
  grading: 'grading',
  examination: 'examination',
  deferral: 'deferral',
  programme: 'programme',
};

const RULE_REASON: Record<string, string> = {
  policy_missing: 'there is no approved standing rule',
  evidence_incomplete: 'the calculated value and its source are both required',
  calculation_mismatch: "the evidence does not use the rule's calculation version",
  outcome_not_in_rule: 'the rule does not define that outcome for this kind of decision',
};

export const REINSTATEMENT_REASON: Record<string, string> = {
  programme_withdrawn: 'The programme is no longer available.',
  offering_not_open: 'The programme offering is closed for new starts.',
  prerequisites_unmet: 'The learner does not meet the current programme prerequisites.',
};

/** Exact revalidation reasons from a TERTIARY.REINSTATEMENT.REFUSED answer. */
export function reinstatementReasons(refusal: Refusal): string[] {
  const reasons = refusal.details?.reasons;
  return Array.isArray(reasons) ? reasons.filter((r): r is string => typeof r === 'string') : [];
}

/** Plain-language message for a refused write; a refusal never reads as success. */
export function refusalText(refusal: Refusal): string {
  const policy = typeof refusal.details?.policy === 'string' ? refusal.details.policy : null;
  const policyName = policy ? (POLICY_LABEL[policy] ?? policy) : 'required';
  switch (refusal.code) {
    case 'TERTIARY.POLICY.MISSING':
      return `The school has no approved ${policyName} policy for this decision. Nothing was recorded.`;
    case 'TERTIARY.POLICY.STALE':
      return `The ${policyName} policy you chose is no longer the current version. Choose the current version.`;
    case 'TERTIARY.POLICY.INVALID':
      return `The ${policyName} policy cannot be used as published. Ask the registrar to republish it.`;
    case 'TERTIARY.REVIEWER.CONFLICT_OF_INTEREST':
      return 'You cannot decide on your own record. Another decision-maker must do this.';
    case 'TERTIARY.STATE.CONFLICT':
      return 'These records changed since you opened them, or a correction must name the latest decision. Reload and try again.';
    case 'TERTIARY.PROGRESSION.RULE_REFUSED': {
      const reason = refusal.details?.reason;
      const why = typeof reason === 'string' ? RULE_REASON[reason] : undefined;
      return `The decision does not satisfy the approved standing rule${why ? `: ${why}` : ''}.`;
    }
    case 'TERTIARY.DEFERRAL.INTERVAL_INVALID':
      return 'The deferral interval is empty or longer than the approved policy allows.';
    case 'TERTIARY.REINSTATEMENT.REFUSED':
      return 'Reinstatement was refused because the current programme rules are not met.';
    case 'TERTIARY.RESOURCE.NOT_FOUND':
      return 'The record or programme offering was not found for this school.';
    case 'TERTIARY.ACCESS.NOT_AUTHORISED':
      return 'You do not hold the authority for this kind of decision.';
    case 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST':
      return 'This decision was already sent with different details. Reload before trying again.';
    default:
      break;
  }
  if (refusal.status === 401 || refusal.status === 403) {
    return 'You do not have permission to record this decision.';
  }
  if (refusal.status === 429) return 'Too many decisions in a short time. Wait a minute and try again.';
  // INV-VERIFY-191: no answer, a 408 or a 5xx says nothing about the decision.
  if (isOutcomeUnknownStatus(refusal.status ?? null)) {
    return 'We could not confirm whether the decision was saved. Try again: the retry sends the same decision and cannot record it twice.';
  }
  return 'The decision was not saved. Nothing changed. Try again.';
}

// ------------------------------------------------------------ validation

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value.trim());
export const isLocalDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Calendar days between two school-local dates (no timezone shifting). */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  );
}
