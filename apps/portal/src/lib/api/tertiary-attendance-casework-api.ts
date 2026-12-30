/**
 * Feature 86 casework API: advisory notices (US-86.2), absence excuses
 * (US-86.3), engagement indicators (US-86.5) and academic exceptions plus
 * appeals (US-86.7).
 *
 * Wire shapes mirror backend/src/attendance/dto/tertiary-notices.dto.ts,
 * tertiary-excuses.dto.ts, tertiary-exceptions-appeals.dto.ts and
 * tertiary-engagement.dto.ts. Every mutation carries an `Idempotency-Key`
 * header equal to the body `intent_id`; callers reuse the same intent when
 * they retry the same request. Errors are discriminated by envelope `code`,
 * never by HTTP status.
 */
import { backendApi } from './backendApi';

const BASE = '/tertiary/attendance';

export const CASEWORK_NOTICE_CHANNELS = ['IN_APP', 'EMAIL', 'SMS'] as const;
export const CASEWORK_NOTICE_AUDIENCES = ['LEARNER', 'GUARDIAN'] as const;
export const CASEWORK_APPEAL_TARGETS = [
  'ELIGIBILITY_DECISION',
  'EXCUSE_DECISION',
  'EXCEPTION_DECISION',
  'NOTICE',
] as const;

export type CaseworkNoticeChannel = (typeof CASEWORK_NOTICE_CHANNELS)[number];
export type CaseworkNoticeAudience = (typeof CASEWORK_NOTICE_AUDIENCES)[number];
export type CaseworkAppealTarget = (typeof CASEWORK_APPEAL_TARGETS)[number];

export interface CaseworkPageMeta { limit: number; hasMore: boolean; nextCursor: string | null }

// ---------------------------------------------------------------- notices
export interface CaseworkIssueNoticeInput {
  learner_id: string;
  cohort_id: string;
  projection_version: string;
  policy_rule_id: string;
  wording_key: string;
  locale: string;
  audiences: CaseworkNoticeAudience[];
  channels: CaseworkNoticeChannel[];
  carries_sensitive_percentage: boolean;
  corrects_id?: string;
}
export interface CaseworkNoticeDelivery {
  id: string;
  channel: CaseworkNoticeChannel | string;
  audience: CaseworkNoticeAudience | string;
  state: 'PENDING' | 'DELIVERED' | 'DENIED' | 'WITHDRAWN' | string;
  denial_code: string | null;
  attempted_at: string | null;
}
export interface CaseworkNoticeView {
  id: string;
  learner_id: string;
  wording_key: string;
  locale: string;
  state: 'ISSUED' | 'WITHDRAWN' | 'CORRECTED' | string;
  corrects_id: string | null;
  deliveries: CaseworkNoticeDelivery[];
  is_academic_decision: false;
}
export interface CaseworkNoticeDeliveryPage { data: CaseworkNoticeDelivery[]; meta: CaseworkPageMeta }

// ---------------------------------------------------------------- excuses
export interface CaseworkRequestExcuseInput {
  session_id: string;
  learner_id: string;
  policy_rule_id: string;
  reason_category: string;
  minimum_evidence?: string;
  health_evidence_refs?: string[];
}
export interface CaseworkDecideExcuseInput {
  outcome: 'APPROVED' | 'REJECTED';
  denominator_effect?: string;
  base_version: number;
  reason: string;
}
export interface CaseworkExcuseOutcome {
  id: string;
  session_id: string;
  learner_id: string;
  outcome: 'REQUESTED' | 'APPROVED' | 'REJECTED' | string;
  denominator_effect: string | null;
  decision_version: number;
}
export interface CaseworkExcuseEvidenceItem { scan_state: 'QUARANTINED' | 'CLEAN' | string; reference: string | null }
export interface CaseworkExcuseEvidence extends CaseworkExcuseOutcome { evidence: CaseworkExcuseEvidenceItem[] }

// ------------------------------------------------------ exceptions/appeals
export interface CaseworkRequestExceptionInput {
  learner_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  exception_policy_id: string;
  reason: string;
  evidence_refs: string[];
  expires_at: string;
  supersedes_id?: string;
}
export interface CaseworkDecideExceptionInput { outcome: 'APPROVED' | 'REJECTED'; reason: string }
export interface CaseworkExceptionView {
  id: string;
  learner_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  state: 'REQUESTED' | 'APPROVED' | 'REJECTED' | string;
  requested_by: string;
  approved_by: string | null;
  expires_at: string;
  decided_at: string | null;
  supersedes_id: string | null;
}
export interface CaseworkFileAppealInput {
  target_kind: CaseworkAppealTarget;
  target_id: string;
  base_version: number;
  reasons: string;
}
export interface CaseworkDecideAppealInput { outcome: 'UPHELD' | 'NOT_UPHELD'; base_version: number; reasons: string }
export interface CaseworkAppealView {
  id: string;
  target_kind: CaseworkAppealTarget | string;
  target_id: string;
  learner_id: string;
  status: 'OPEN' | 'DECIDED' | string;
  base_version: number;
  outcome: 'UPHELD' | 'NOT_UPHELD' | null;
  outcome_version: number;
}

// ------------------------------------------------------------- engagement
export interface CaseworkEngagementQuery { model_rule_id: string; cohort_key?: string; limit?: number; cursor?: string }
export interface CaseworkEngagementItem {
  id: string;
  cohort_key: string;
  cohort_size: number;
  source_complete: boolean;
  published: boolean;
  indicator: Record<string, unknown> | null;
  interpretation: string | null;
  suppression: string | null;
  human_review: boolean;
  contestation_state: string;
}
export interface CaseworkEngagementPage {
  model: { model_version: string; purpose: string } | null;
  data: CaseworkEngagementItem[];
  meta: CaseworkPageMeta;
  decides_academic_consequence: false;
}

// ----------------------------------------------------------------- errors
export type CaseworkErrorKind =
  | 'not_enabled'
  | 'denied'
  | 'not_available'
  | 'separation_of_duties'
  | 'expired'
  | 'stale'
  | 'conflict'
  | 'policy_missing'
  | 'pending_evidence'
  | 'idempotency_conflict'
  | 'invalid'
  | 'rate_limited'
  | 'network'
  | 'unknown';

const CODE_KIND: Record<string, CaseworkErrorKind> = {
  RELEASE_AUTHORITY_UNAVAILABLE: 'not_enabled',
  'RELEASE.OPERATION.DISABLED': 'not_enabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'not_enabled',
  'TERTIARY_ATTENDANCE.OPERATION.DISABLED': 'not_enabled',
  'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED': 'denied',
  FORBIDDEN: 'denied',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'denied',
  'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND': 'not_available',
  'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED': 'separation_of_duties',
  'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED': 'expired',
  'TERTIARY_ATTENDANCE.BASE.STALE': 'stale',
  'TERTIARY_ATTENDANCE.STATE.CONFLICT': 'conflict',
  'TERTIARY_ATTENDANCE.POLICY.MISSING': 'policy_missing',
  'TERTIARY_ATTENDANCE.EVIDENCE.PENDING': 'pending_evidence',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'idempotency_conflict',
  IDEMPOTENCY_CONFLICT: 'idempotency_conflict',
  VALIDATION_ERROR: 'invalid',
  BAD_REQUEST: 'invalid',
  TOO_MANY_REQUESTS: 'rate_limited',
  RATE_LIMITED: 'rate_limited',
};

export class CaseworkApiError extends Error {
  readonly kind: CaseworkErrorKind;
  readonly code: string | null;
  readonly correlationId: string | null;
  constructor(kind: CaseworkErrorKind, code: string | null, correlationId: string | null) {
    super(`casework:${kind}`);
    this.name = 'CaseworkApiError';
    this.kind = kind;
    this.code = code;
    this.correlationId = correlationId;
  }
}

function rec(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function headerValue(headers: unknown, name: string): string | null {
  const h = rec(headers);
  if (!h) return null;
  const getter = h.get;
  if (typeof getter === 'function') {
    const v = (getter as (n: string) => unknown).call(h, name);
    if (typeof v === 'string' && v) return v;
  }
  const v = h[name] ?? h[name.toLowerCase()];
  return typeof v === 'string' && v ? v : null;
}

/** Maps any transport error to a typed casework error (code-discriminated). */
export function toCaseworkError(error: unknown): CaseworkApiError {
  if (error instanceof CaseworkApiError) return error;
  const response = rec(rec(error)?.response);
  if (!response) return new CaseworkApiError('network', null, null);
  const body = rec(response.data);
  const envelope = rec(body?.error);
  const rawCode = envelope?.code ?? body?.code;
  const code = typeof rawCode === 'string' ? rawCode : null;
  const meta = rec(body?.meta);
  const metaId = meta?.requestId ?? envelope?.requestId;
  const correlationId =
    headerValue(response.headers, 'x-request-id') ??
    headerValue(response.headers, 'x-correlation-id') ??
    (typeof metaId === 'string' ? metaId : null);
  const kind: CaseworkErrorKind = code ? (CODE_KIND[code] ?? 'unknown') : 'unknown';
  return new CaseworkApiError(kind, code, correlationId);
}

/** A fresh intent id; reuse it for every retry of the same request. */
export function newCaseworkIntent(): string {
  return crypto.randomUUID();
}

async function idempotentPost<T>(path: string, intentId: string, body: object): Promise<T> {
  try {
    const { data } = await backendApi.post<T>(path, { intent_id: intentId, ...body }, {
      headers: { 'Idempotency-Key': intentId },
    });
    return data;
  } catch (error) {
    throw toCaseworkError(error);
  }
}

async function read<T>(path: string, params?: object): Promise<T> {
  try {
    const { data } = await backendApi.get<T>(path, params ? { params } : undefined);
    return data;
  } catch (error) {
    throw toCaseworkError(error);
  }
}

const seg = (id: string) => encodeURIComponent(id);

export const caseworkApi = {
  issueNotice: (intentId: string, input: CaseworkIssueNoticeInput) =>
    idempotentPost<CaseworkNoticeView>(`${BASE}/notices`, intentId, input),
  withdrawNotice: (intentId: string, noticeId: string, reason: string) =>
    idempotentPost<CaseworkNoticeView>(`${BASE}/notices/${seg(noticeId)}/withdrawal`, intentId, { reason }),
  noticeDeliveries: (noticeId: string, page: { limit?: number; cursor?: string } = {}) =>
    read<CaseworkNoticeDeliveryPage>(`${BASE}/notices/${seg(noticeId)}/deliveries`, { limit: page.limit ?? 25, ...(page.cursor ? { cursor: page.cursor } : {}) }),

  requestExcuse: (intentId: string, input: CaseworkRequestExcuseInput) =>
    idempotentPost<CaseworkExcuseOutcome>(`${BASE}/excuses`, intentId, input),
  decideExcuse: (intentId: string, excuseId: string, input: CaseworkDecideExcuseInput) =>
    idempotentPost<CaseworkExcuseOutcome>(`${BASE}/excuses/${seg(excuseId)}/decision`, intentId, input),
  excuseOutcome: (excuseId: string) => read<CaseworkExcuseOutcome>(`${BASE}/excuses/${seg(excuseId)}`),
  /** Restricted: call only on an explicit reviewer action. */
  excuseEvidence: (excuseId: string) => read<CaseworkExcuseEvidence>(`${BASE}/excuses/${seg(excuseId)}/evidence`),

  requestException: (intentId: string, input: CaseworkRequestExceptionInput) =>
    idempotentPost<CaseworkExceptionView>(`${BASE}/exceptions`, intentId, input),
  decideException: (intentId: string, exceptionId: string, input: CaseworkDecideExceptionInput) =>
    idempotentPost<CaseworkExceptionView>(`${BASE}/exceptions/${seg(exceptionId)}/decision`, intentId, input),
  fileAppeal: (intentId: string, input: CaseworkFileAppealInput) =>
    idempotentPost<CaseworkAppealView>(`${BASE}/appeals`, intentId, input),
  decideAppeal: (intentId: string, appealId: string, input: CaseworkDecideAppealInput) =>
    idempotentPost<CaseworkAppealView>(`${BASE}/appeals/${seg(appealId)}/decision`, intentId, input),

  engagement: (query: CaseworkEngagementQuery) =>
    read<CaseworkEngagementPage>('/tertiary/analytics/engagement', { ...query, limit: Math.min(query.limit ?? 25, 100) }),
};
