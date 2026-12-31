/**
 * Feature 91 wire shapes (as the NestJS competency services return them) and
 * the error-envelope readers. Clients discriminate refusals by `code` only,
 * never by HTTP status (features/README.md convention). These shapes are a
 * hand projection until the generated `@brightpath/shared` client carries the
 * competency operations; the backend remains the source of truth.
 */

/** Rule vocabulary, components and policy, exactly as the rule version states them. */
export interface CompetencyRuleVersionView {
  id: string;
  version: number;
  vocabulary: { competent: string[]; notYetCompetent: string[] };
  components: Array<{ key: string; evidenceForms: string[] }>;
  composition: { kind: 'all' | 'any' | 'at_least'; components: string[]; n?: number };
  accommodations: Array<{ key: string; componentKey: string; evidenceForm: string }>;
  assessorAuthority: {
    requireQualification: boolean;
    requireIndependence: boolean;
    requireSecondAssessor: boolean;
  };
  attemptPolicy: {
    maxAttempts: number;
    windowDays: number | null;
    /** Absent on rules written before the interval existed: no interval. */
    minIntervalDays?: number | null;
    costRequired: boolean;
    safetyPreconditions: string[];
    appealRoute: string;
    remedialSupport: string | null;
  } | null;
  awardRule: { requiredUnitKeys: string[] } | null;
}

export interface CompetencyUnitVersionView {
  id: string;
  organization_id: string;
  unit_key: string;
  version_no: number;
  state: string;
  components: string[];
  required_evidence: Array<{ componentKey: string; evidenceForms: string[] }>;
  rule_version_id: string;
  created_at: string;
}

export interface CompetencyAttemptPolicySnapshot {
  maxAttempts: number | null;
  windowDays: number | null;
  minIntervalDays?: number | null;
  costRequired: boolean;
  safetyPreconditions: string[];
  appealRoute: string | null;
  remedialSupport: string | null;
  costSettlementRef: string | null;
  safetyConfirmed: string[];
}

export interface CompetencyComponentOutcome {
  id: string;
  attempt_id: string;
  component_key: string;
  value: string;
  assessor_staff_id: string;
  evidence_form: string;
  evidence_refs: string[];
  accommodation_id: string | null;
  rule_version_id: string;
  unit_version_id: string;
  recorded_at: string;
}

export interface CompetencyAttempt {
  id: string;
  student_id: string;
  unit_version_id: string;
  rule_version_id: string;
  attempt_no: number;
  policy_snapshot: CompetencyAttemptPolicySnapshot;
  support_offered: string | null;
  appeal_state: string;
  opened_by: string;
  opened_at: string;
  outcomes: CompetencyComponentOutcome[];
}

export interface CompetencyAccommodation {
  id: string;
  student_id: string;
  unit_version_id: string;
  rule_version_id: string;
  accommodation_key: string;
  approved_by: string;
  approval_reference: string;
  withdrawn: boolean;
  supersedes: string | null;
  created_at: string;
}

export type CompetencyAwardEligibility =
  | { result: 'no_rule' }
  | {
      result: 'eligible' | 'not_eligible';
      ruleVersionId: string;
      requiredUnitKeys: string[];
      unmetUnitKeys: string[];
      evidenceOutcomeIds: string[];
    };

/** Mirrors backend TVET_AWARD_DECISIONS. */
export const COMPETENCY_AWARD_DECISIONS = ['award', 'refuse', 'withdraw', 'correct'] as const;
export type CompetencyAwardDecisionKind = (typeof COMPETENCY_AWARD_DECISIONS)[number];

export interface CompetencyAwardDecision {
  id: string;
  student_id: string;
  program_id: string;
  rule_version_id: string;
  decision: CompetencyAwardDecisionKind;
  evidence_set: unknown;
  reason: string;
  decided_by: string;
  supersedes: string | null;
  created_at: string;
}

export interface Paged<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

/** The attempt and award-decision lists page by cursor. */
export interface KeysetPage<T> {
  data: T[];
  pagination: 'LIVE_KEYSET';
  limit: number;
  next_cursor: string | null;
}

/** backendApi unwraps the { success, data } envelope; tolerate a wrapped shape too. */
export function unwrapCompetency<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function envelopeError(error: unknown): Record<string, unknown> | null {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) return nested as Record<string, unknown>;
  return data as Record<string, unknown>;
}

/** Registered refusal code (`COMPETENCY.*`), read from the error envelope only. */
export function competencyErrorCode(error: unknown): string | null {
  const code = envelopeError(error)?.code;
  return typeof code === 'string' ? code : null;
}

/** Refusal details (for example the appeal route or the missing approval). */
export function competencyErrorDetails(error: unknown): Record<string, unknown> {
  const details = envelopeError(error)?.details;
  return typeof details === 'object' && details !== null
    ? (details as Record<string, unknown>)
    : {};
}

export function competencyHttpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

/** True when a proposed read route is not deployed yet (absent or disabled). */
export function competencyReadUnavailable(error: unknown): boolean {
  const status = competencyHttpStatus(error);
  const code = competencyErrorCode(error);
  return (
    status === 404 ||
    status === 503 ||
    code === 'RELEASE.OPERATION.DISABLED' ||
    code === 'RELEASE_AUTHORITY_UNAVAILABLE'
  );
}

export function newCompetencyIntentId(): string {
  return crypto.randomUUID();
}

export function idempotencyHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
