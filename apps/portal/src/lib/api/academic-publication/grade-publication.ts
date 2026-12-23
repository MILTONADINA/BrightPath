/**
 * Feature 01 (academic publication) — typed portal client for grade
 * publication, correction, withdrawal and the staff read projections.
 *
 * Backend: backend/src/academic-publication/
 *   POST /academic-publication/grades/:versionId/publication   (BP-GRADE-PUBLISH-001, FR-009)
 *   POST /academic-publication/grades/:versionId/corrections   (BP-GRADE-CORRECT-001, FR-010)
 *   POST /academic-publication/grades/:versionId/withdrawal    (BP-GRADE-WITHDRAW-001, FR-011)
 *   GET  /academic-publication/grades/published                (keyset, limit <= 100)
 *   GET  /academic-publication/grades/history/:learnerId       (keyset, limit <= 100)
 *
 * Every mutation carries ONE stable intent: the same `intent_id` in the body
 * and in the `Idempotency-Key` header. A caller retrying an indeterminate
 * attempt (timeout, network loss, 5xx) MUST reuse the same intent so the
 * server replays the first outcome instead of appending a second version.
 *
 * Output types are allowlists: no rank, position, percentile, ability, risk
 * or progression field exists on them (FR-001), and an unentered value is
 * `null` with `value_status: 'NOT_ENTERED'`, never zero.
 */
import { isAxiosError } from 'axios';
import { backendApi } from '../backendApi';

const BASE = '/academic-publication/grades';

/** Server ceiling for every list read of this feature. */
export const ACADEMIC_PUBLICATION_PAGE_MAX = 100;

/**
 * The only publication audience of FIRST_SCHOOL_PORTAL_V1 (FR-009, FR-014,
 * O-01-2). No learner or guardian audience exists in the first profile.
 */
export const GRADE_PUBLICATION_AUDIENCES = ['AUTHORIZED_STAFF'] as const;
export type GradePublicationAudience = (typeof GRADE_PUBLICATION_AUDIENCES)[number];

export type GradeVersionState =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RETURNED'
  | 'MODERATED'
  | 'APPROVED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'WITHDRAWN';

export type GradeVersionSource =
  | 'PORTAL'
  | 'BULK_DRAFT'
  | 'CORRECTION'
  | 'APPEAL_CORRECTION'
  | 'REVIEW';

/** One immutable grade version (allowlisted server view). */
export interface GradeVersionView {
  id: string;
  assessment_id: string;
  learner_id: string;
  version: number;
  state: GradeVersionState;
  source: GradeVersionSource;
  /** Decimal string; null when not entered (never coerced to zero). */
  value: string | null;
  value_status: 'NOT_ENTERED' | 'ENTERED';
  max_value: string;
  base_version: number | null;
  supersedes_version_id: string | null;
  correction_of_version_id: string | null;
  appeal_id: string | null;
  reason: string | null;
  acted_by: string;
  acted_at: string;
}

/** One row of the current published projection (one current state per learner). */
export interface PublishedGradeRow {
  learner_id: string;
  assessment_id: string;
  grade_version_id: string;
  version: number;
  value: string | null;
  value_status: 'NOT_ENTERED' | 'ENTERED';
  max_value: string;
  projection_version: number;
}

export interface PublishedGradePage {
  items: PublishedGradeRow[];
  pagination: 'LIVE_KEYSET';
  next_cursor: string | null;
}

export interface GradeHistoryPage {
  items: GradeVersionView[];
  pagination: 'LIVE_KEYSET';
  next_before_version: number | null;
}

export interface PublishGradeInput {
  intentId: string;
  audience: GradePublicationAudience;
}

export interface CorrectGradeInput {
  intentId: string;
  /** Decimal string, e.g. "47" or "47.5". */
  value: string;
  reason: string;
}

export interface WithdrawGradeInput {
  intentId: string;
  reason: string;
  /** Staff-facing withdrawal notice text. */
  notice: string;
}

/** Mirrors ACADEMIC_DECIMAL_PATTERN in the backend DTO (UX duplicate only). */
export const ACADEMIC_DECIMAL_PATTERN = /^\d{1,8}(\.\d{1,4})?$/;
/** Mirrors ACADEMIC_REASON_MAX in the backend DTO (UX duplicate only). */
export const ACADEMIC_REASON_MAX = 500;

/** A fresh client-generated intent id (UUID v4). */
export function newAcademicIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function clampLimit(limit?: number): number | undefined {
  if (limit === undefined) return undefined;
  return Math.max(1, Math.min(ACADEMIC_PUBLICATION_PAGE_MAX, Math.trunc(limit)));
}

/** Publish one APPROVED version to the authorized staff audience. */
export async function publishGradeVersion(
  versionId: string,
  input: PublishGradeInput,
): Promise<GradeVersionView> {
  const { data } = await backendApi.post<GradeVersionView>(
    `${BASE}/${encodeURIComponent(versionId)}/publication`,
    { intent_id: input.intentId, audience: input.audience },
    intentHeaders(input.intentId),
  );
  return data;
}

/** Append one reasoned correction of a published version. */
export async function correctGradeVersion(
  versionId: string,
  input: CorrectGradeInput,
): Promise<GradeVersionView> {
  const { data } = await backendApi.post<GradeVersionView>(
    `${BASE}/${encodeURIComponent(versionId)}/corrections`,
    { intent_id: input.intentId, value: input.value, reason: input.reason },
    intentHeaders(input.intentId),
  );
  return data;
}

/** Withdraw one published version from the current projection (history kept). */
export async function withdrawGradeVersion(
  versionId: string,
  input: WithdrawGradeInput,
): Promise<GradeVersionView> {
  const { data } = await backendApi.post<GradeVersionView>(
    `${BASE}/${encodeURIComponent(versionId)}/withdrawal`,
    { intent_id: input.intentId, reason: input.reason, notice: input.notice },
    intentHeaders(input.intentId),
  );
  return data;
}

/** One keyset page of the current published projection for an assessment. */
export async function listPublishedGrades(params: {
  assessmentId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PublishedGradePage> {
  const { data } = await backendApi.get<PublishedGradePage>(`${BASE}/published`, {
    params: {
      assessment_id: params.assessmentId,
      ...(params.cursor ? { cursor: params.cursor } : {}),
      ...(params.limit !== undefined ? { limit: clampLimit(params.limit) } : {}),
    },
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    pagination: 'LIVE_KEYSET',
    next_cursor: data?.next_cursor ?? null,
  };
}

/** What a publisher reads of one version waiting for publication (FR-020). */
export type AwaitingPublicationRow = Pick<
  GradeVersionView,
  'id' | 'assessment_id' | 'learner_id' | 'version' | 'state' | 'value' | 'value_status' | 'max_value'
>;

/** One keyset page of approved, unpublished versions of one assessment. */
export async function listGradesAwaitingPublication(params: {
  assessmentId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<{ items: AwaitingPublicationRow[]; next_cursor: string | null }> {
  const { data } = await backendApi.get<{ items: AwaitingPublicationRow[]; next_cursor: string | null }>(
    `${BASE}/awaiting-publication`,
    {
      params: {
        assessment_id: params.assessmentId,
        ...(params.cursor ? { cursor: params.cursor } : {}),
        ...(params.limit !== undefined ? { limit: clampLimit(params.limit) } : {}),
      },
    },
  );
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor ?? null,
  };
}

/** One keyset page (newest first) of a learner's authorized version history. */
export async function fetchGradeHistory(params: {
  learnerId: string;
  assessmentId: string;
  beforeVersion?: number | null;
  limit?: number;
}): Promise<GradeHistoryPage> {
  const { data } = await backendApi.get<GradeHistoryPage>(
    `${BASE}/history/${encodeURIComponent(params.learnerId)}`,
    {
      params: {
        assessment_id: params.assessmentId,
        ...(params.beforeVersion ? { before_version: params.beforeVersion } : {}),
        ...(params.limit !== undefined ? { limit: clampLimit(params.limit) } : {}),
      },
    },
  );
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    pagination: 'LIVE_KEYSET',
    next_before_version: data?.next_before_version ?? null,
  };
}

/** Normalised failure of an academic-publication call. */
export interface AcademicPublicationError {
  /** HTTP status, or null when no response arrived (indeterminate). */
  status: number | null;
  /** Server domain code, e.g. GRADE.VERSION.STALE_BASE. */
  code: string | null;
  message: string;
  details: Record<string, unknown> | null;
  /**
   * True when the mutation may have committed (no response, timeout or 5xx):
   * the caller must retry with the SAME intent, never a new one.
   */
  indeterminate: boolean;
}

/** Read the canonical `{ error: { code, message, details } }` envelope. */
export function toAcademicPublicationError(error: unknown): AcademicPublicationError {
  if (isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const body = error.response?.data as
      | { error?: { code?: unknown; message?: unknown; details?: unknown } }
      | undefined;
    const envelope = body?.error;
    return {
      status,
      code: typeof envelope?.code === 'string' ? envelope.code : null,
      message:
        typeof envelope?.message === 'string' ? envelope.message : error.message,
      details:
        envelope?.details && typeof envelope.details === 'object'
          ? (envelope.details as Record<string, unknown>)
          : null,
      indeterminate: status === null || status >= 500,
    };
  }
  return {
    status: null,
    code: null,
    message: error instanceof Error ? error.message : 'Unknown error',
    details: null,
    indeterminate: true,
  };
}
