/**
 * Typed client for the feature-01 grade draft/submit lifecycle
 * (BP-GRADE-DRAFT-001, BP-GRADE-BULK-DRAFT-001, BP-GRADE-SUBMIT-001).
 *
 * Every call goes through the backend API only. Effectful calls send the
 * same `intent_id` in the body and as the `Idempotency-Key` header; the
 * caller reuses that intent on a retry of the SAME authored payload, so a
 * lost response or a double click collapses to one effect on the server.
 * Scores travel as exact decimal strings (never binary floats); `null` means
 * "not entered" and is never sent as zero. No client total, rank, role, scope
 * or publication state is ever sent: the server recomputes under its bound
 * policy (FR-004, FR-018).
 */
import { backendApi } from '@/lib/api/backendApi';

/** Mirrors backend ACADEMIC_DECIMAL_PATTERN (up to 8.4 digits, no sign). */
export const GRADE_DECIMAL_PATTERN = /^\d{1,8}(\.\d{1,4})?$/;
/** Mirrors backend ACADEMIC_COHORT_MAX / COHORT_READ_CAP. */
export const GRADE_COHORT_MAX = 500;

export type GradeVersionState =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RETURNED'
  | 'MODERATED'
  | 'APPROVED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'WITHDRAWN';

/** Allow-listed server projection (backend grade-version-view.helper.ts). */
export interface GradeVersionView {
  id: string;
  assessment_id: string;
  learner_id: string;
  version: number;
  state: GradeVersionState | string;
  source: string;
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

export interface GradeIntentVersions {
  assessment_id: string;
  versions: GradeVersionView[];
}

export interface SaveGradeDraftInput {
  assessmentId: string;
  learnerId: string;
  intentId: string;
  /** Version the teacher edited; null only for the first draft. */
  baseVersion: number | null;
  /** Exact decimal string, or null for "not entered". */
  value: string | null;
  /** Maximum the teacher drafted against (exact decimal string). */
  draftedMaxValue: string;
}

export interface SubmitGradesInput {
  intentId: string;
  assessmentId: string;
  baseVersions: { learner_id: string; version: number }[];
}

export interface BulkDraftEntry {
  learner_id: string;
  /** null leaves the learner unchanged (a blank never becomes zero). */
  value: string | null;
}

export interface BulkDraftChange {
  learner_id: string;
  base_version: number | null;
  before: string | null;
  after: string;
}

export interface BulkDraftPreview {
  assessment_id: string;
  changes: BulkDraftChange[];
  preview_digest: string;
}

/** Typed error codes this journey reacts to (backend error-codes.ts). */
export const GRADE_ERROR = {
  STALE_BASE: 'GRADE.VERSION.STALE_BASE',
  CONCURRENT_CHANGE: 'GRADE.VERSION.CONCURRENT_CHANGE',
  INVALID_TRANSITION: 'GRADE.VERSION.INVALID_TRANSITION',
  OUT_OF_RANGE: 'GRADE.VALUE.OUT_OF_RANGE',
  SCALE_CHANGED: 'GRADE.SCALE.CHANGED',
  ASSIGNMENT_REQUIRED: 'GRADE.ASSIGNMENT.REQUIRED',
  NOT_ON_ROSTER: 'GRADE.LEARNER.NOT_ON_ROSTER',
  SUBMISSION_INCOMPLETE: 'GRADE.SUBMISSION.INCOMPLETE',
  STAGE_DISABLED: 'GRADE.STAGE.DISABLED',
  BULK_PREVIEW_STALE: 'GRADE.BULK.PREVIEW_STALE',
  ASSESSMENT_NOT_FOUND: 'GRADE.ASSESSMENT.NOT_FOUND',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  CAPABILITY_NOT_GRANTED: 'ACADEMIC.CAPABILITY.NOT_GRANTED',
  POLICY_NOT_SIGNED: 'ACADEMIC.POLICY.NOT_SIGNED',
  INTENT_REUSED: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
} as const;

/**
 * Outcome of a failed lifecycle call. `kind: 'unknown'` means no HTTP answer
 * arrived (network loss / timeout): the effect may or may not have happened,
 * so the UI must say so and retry with the SAME intent.
 */
export type GradeCallFailure =
  | {
      kind: 'refused';
      status: number;
      code: string | null;
      message: string | null;
      details: Record<string, unknown> | null;
    }
  | { kind: 'unknown' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Read the canonical `{ error: { code, message, details } }` envelope. */
export function readGradeFailure(error: unknown): GradeCallFailure {
  const response = isRecord(error) ? error.response : undefined;
  if (!isRecord(response) || typeof response.status !== 'number') {
    return { kind: 'unknown' };
  }
  const body = isRecord(response.data) ? response.data : null;
  const envelope = body && isRecord(body.error) ? body.error : body;
  const code = envelope && typeof envelope.code === 'string' ? envelope.code : null;
  const message =
    envelope && typeof envelope.message === 'string' ? envelope.message : null;
  const details =
    envelope && isRecord(envelope.details) ? envelope.details : null;
  return { kind: 'refused', status: response.status, code, message, details };
}

/** Fresh client intent id (UUID v4). */
export function newGradeIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/** PUT one learner draft as a new version (FR-004). */
export async function saveGradeDraft(
  input: SaveGradeDraftInput,
): Promise<GradeVersionView> {
  const { data } = await backendApi.put<GradeVersionView>(
    `/academic-publication/grades/drafts/${encodeURIComponent(input.assessmentId)}/${encodeURIComponent(input.learnerId)}`,
    {
      intent_id: input.intentId,
      base_version: input.baseVersion,
      value: input.value,
      drafted_max_value: input.draftedMaxValue,
    },
    intentHeaders(input.intentId),
  );
  return data;
}

/** POST a complete cohort of drafts for the configured next review (FR-006). */
export async function submitGrades(
  input: SubmitGradesInput,
): Promise<GradeIntentVersions> {
  const { data } = await backendApi.post<GradeIntentVersions>(
    '/academic-publication/grades/submissions',
    {
      intent_id: input.intentId,
      assessment_id: input.assessmentId,
      base_versions: input.baseVersions,
    },
    intentHeaders(input.intentId),
  );
  return data;
}

/** Preview exact before/after values of a bulk draft change (FR-005; profile-denied). */
export async function previewBulkGradeDraft(
  assessmentId: string,
  entries: BulkDraftEntry[],
): Promise<BulkDraftPreview> {
  const { data } = await backendApi.post<BulkDraftPreview>(
    `/academic-publication/grades/drafts/${encodeURIComponent(assessmentId)}/bulk-transform/preview`,
    { entries },
  );
  return data;
}

/** Confirm a previewed bulk change; the digest binds exact bases and values. */
export async function confirmBulkGradeDraft(
  assessmentId: string,
  input: { intentId: string; entries: BulkDraftEntry[]; previewDigest: string },
): Promise<GradeIntentVersions> {
  const { data } = await backendApi.post<GradeIntentVersions>(
    `/academic-publication/grades/drafts/${encodeURIComponent(assessmentId)}/bulk-transform`,
    {
      intent_id: input.intentId,
      entries: input.entries,
      preview_digest: input.previewDigest,
    },
    intentHeaders(input.intentId),
  );
  return data;
}

/** Newest authorized version of one learner's grade, or null when none exists. */
export async function fetchLatestGradeVersion(
  assessmentId: string,
  learnerId: string,
): Promise<GradeVersionView | null> {
  const { data } = await backendApi.get<{ items?: GradeVersionView[] }>(
    `/academic-publication/grades/history/${encodeURIComponent(learnerId)}`,
    { params: { assessment_id: assessmentId, limit: 1 } },
  );
  return data?.items?.[0] ?? null;
}

/**
 * Latest version per roster learner, bounded by the cohort cap and fetched
 * with a small concurrency window (low-end devices, slow networks). Any
 * failed read rejects the whole load: a missing read never becomes "not
 * entered" (INV-TRUTH-001).
 */
export async function fetchCohortLatestVersions(
  assessmentId: string,
  learnerIds: readonly string[],
  concurrency = 4,
): Promise<Map<string, GradeVersionView | null>> {
  if (learnerIds.length > GRADE_COHORT_MAX) {
    throw new Error('The cohort exceeds the supported size');
  }
  const result = new Map<string, GradeVersionView | null>();
  let next = 0;
  const worker = async () => {
    while (next < learnerIds.length) {
      const learnerId = learnerIds[next++];
      result.set(learnerId, await fetchLatestGradeVersion(assessmentId, learnerId));
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, learnerIds.length) }, worker),
  );
  return result;
}
