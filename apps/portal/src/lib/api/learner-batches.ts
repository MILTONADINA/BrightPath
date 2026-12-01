/**
 * Feature 96 (BP-BLUEPRINT-0472-001) — learner roster batch API.
 *
 * Mirrors backend/src/enrollments/learner-batch (controllers + DTOs). Every
 * call goes through the authenticated `backendApi` client (same-origin /api
 * BFF); nothing here reaches Supabase.
 *
 * Idempotency (FR-004): the batch `intent_id` is generated ONCE per draft
 * content and reused for validation retries, commit, resume and cancel. The
 * commit route processes one chunk per call, so its Idempotency-Key is bound to
 * the progress point it starts from: a transport retry of the same call
 * replays, while a fresh call after progress gets a fresh key.
 */
import { backendApi } from './backendApi';

export const LEARNER_BATCH_MAX_ITEMS = 1500;
export const LEARNER_BATCH_PAGE_SIZES = [25, 50, 100] as const;
export type LearnerBatchPageSize = (typeof LEARNER_BATCH_PAGE_SIZES)[number];

export type LearnerBatchState =
  'validated' | 'processing' | 'committed' | 'completed_with_failures' | 'cancelled';

export type LearnerBatchOutcome =
  'pending' | 'committed' | 'rejected' | 'conflicted' | 'indeterminate' | 'skipped_duplicate';

export const LEARNER_BATCH_ITEM_CODES = {
  CAPACITY_CHANGED: 'ENROLMENT.BATCH.CAPACITY_CHANGED',
  DUPLICATE_LEARNER_NUMBER: 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER',
  ITEM_REJECTED: 'ENROLMENT.BATCH.ITEM_REJECTED',
  LEARNER_CONFLICT: 'ENROLMENT.BATCH.LEARNER_CONFLICT',
  ENROLMENT_EXISTS: 'ENROLMENT.BATCH.ENROLMENT_EXISTS',
  FIELDS_REQUIRED: 'ENROLMENT.BATCH.FIELDS_REQUIRED',
  TARGET_INVALID: 'ENROLMENT.BATCH.TARGET_INVALID',
  OUTCOME_UNKNOWN: 'ENROLMENT.BATCH.OUTCOME_UNKNOWN',
  CONTENTION: 'ENROLMENT.BATCH.CONTENTION',
} as const;

/**
 * Codes whose learner can be fixed and added again in a NEW batch item. An
 * indeterminate (`OUTCOME_UNKNOWN`) item is deliberately absent: it needs
 * confirmation before anyone re-submits it (open question recorded).
 */
export const LEARNER_BATCH_RETRYABLE_CODES: readonly string[] = [
  LEARNER_BATCH_ITEM_CODES.CONTENTION,
  LEARNER_BATCH_ITEM_CODES.CAPACITY_CHANGED,
  LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
  LEARNER_BATCH_ITEM_CODES.FIELDS_REQUIRED,
];

export const LEARNER_BATCH_SUPERSEDE_KINDS = ['correction', 'exception', 'appeal'] as const;
export const LEARNER_BATCH_SUPERSEDE_REASON_CLASSES = [
  'wrong_learner',
  'wrong_target',
  'data_entry_error',
  'policy_exception',
  'appeal_decision',
] as const;
export const LEARNER_BATCH_SUPERSEDING_OUTCOMES = [
  'withdrawn',
  'resubmission_required',
  'upheld',
] as const;

export interface LearnerBatchItemInput {
  learner_number: string;
  first_name: string;
  last_name: string;
  status: 'enrolled';
  date_of_birth?: string;
  gender?: string;
}

export interface LearnerBatchCreateInput {
  intent_id: string;
  organization_id: string;
  academic_year_id: string;
  items: LearnerBatchItemInput[];
}

export interface LearnerBatchCounts {
  pending: number;
  committed: number;
  rejected: number;
  conflicted: number;
  indeterminate: number;
  skipped_duplicate: number;
}

export interface LearnerBatchSummary {
  batch_id: string;
  intent_id: string;
  organization_id: string;
  academic_year_id: string;
  state: LearnerBatchState;
  total_items: number;
  next_item_index: number;
  counts: LearnerBatchCounts;
  contract_version: number;
}

export interface LearnerBatchItem {
  item_index: number;
  item_id: string;
  learner_number: string;
  first_name: string;
  last_name: string;
  outcome: LearnerBatchOutcome;
  error_code: string | null;
  validation_code: string | null;
  policy_version: string | null;
  effect_id: string | null;
  student_id: string | null;
  enrollment_id: string | null;
  superseding_outcome: string | null;
}

export interface LearnerBatchItemPage {
  data: LearnerBatchItem[];
  meta: { limit: number; hasMore: boolean; nextAfter: number | null };
}

export interface LearnerBatchSupersedeInput {
  intent_id: string;
  kind: (typeof LEARNER_BATCH_SUPERSEDE_KINDS)[number];
  reason_class: (typeof LEARNER_BATCH_SUPERSEDE_REASON_CLASSES)[number];
  outcome: (typeof LEARNER_BATCH_SUPERSEDING_OUTCOMES)[number];
}

export interface LearnerBatchSupersession {
  supersession_id: string;
  item_index: number;
  sequence: number;
  kind: string;
  reason_class: string;
  prior_outcome: string;
  outcome: string;
  withdrawn_enrollment_id: string | null;
}

export interface RosterCohortOption {
  id: string;
  name: string;
  grade_level_id: string | null;
  academic_year_id: string | null;
  class_name: string | null;
}

const BASE = '/enrollments/batches';

export function newLearnerBatchIntentId(): string {
  return crypto.randomUUID();
}

/** FR-004: the no-effect validation pass. Re-sent with the same intent on retry. */
export async function createLearnerBatch(
  input: LearnerBatchCreateInput
): Promise<LearnerBatchSummary> {
  const { data } = await backendApi.post<LearnerBatchSummary>(BASE, input, {
    headers: { 'Idempotency-Key': input.intent_id },
  });
  return data;
}

/**
 * Idempotency-Key for one commit call: bound to the batch intent, the progress
 * point (`next_item_index`) and a generation the caller bumps only after the
 * server definitively answered "no progress" — so a replayed answer can never
 * stall the loop, while a lost-response retry still deduplicates.
 */
export function learnerBatchCommitKey(
  intentId: string,
  nextItemIndex: number,
  generation: number
): string {
  return `${intentId}:commit:${nextItemIndex}:${generation}`;
}

export async function commitLearnerBatch(
  batchId: string,
  intentId: string,
  idempotencyKey: string
): Promise<LearnerBatchSummary> {
  const { data } = await backendApi.post<LearnerBatchSummary>(
    `${BASE}/${batchId}/commit`,
    { intent_id: intentId },
    { headers: { 'Idempotency-Key': idempotencyKey } }
  );
  return data;
}

export async function getLearnerBatch(batchId: string): Promise<LearnerBatchSummary> {
  const { data } = await backendApi.get<LearnerBatchSummary>(`${BASE}/${batchId}`);
  return data;
}

/** Keyset page: items are indexed 0..total-1, so page p starts after p*limit-1. */
export async function listLearnerBatchItems(
  batchId: string,
  page: number,
  limit: LearnerBatchPageSize
): Promise<LearnerBatchItemPage> {
  const { data } = await backendApi.get<LearnerBatchItemPage>(`${BASE}/${batchId}/items`, {
    params: { limit, after: page * limit - 1 },
  });
  return data;
}

export async function cancelLearnerBatch(
  batchId: string,
  intentId: string
): Promise<LearnerBatchSummary> {
  const { data } = await backendApi.post<LearnerBatchSummary>(
    `${BASE}/${batchId}/cancel`,
    { intent_id: intentId },
    { headers: { 'Idempotency-Key': `${intentId}:cancel` } }
  );
  return data;
}

/** FR-005: appends a reasoned superseding outcome; the original stays visible. */
export async function supersedeLearnerBatchItem(
  batchId: string,
  itemIndex: number,
  input: LearnerBatchSupersedeInput
): Promise<LearnerBatchSupersession> {
  const { data } = await backendApi.post<LearnerBatchSupersession>(
    `${BASE}/${batchId}/items/${itemIndex}/supersede`,
    input,
    { headers: { 'Idempotency-Key': input.intent_id } }
  );
  return data;
}

export interface RosterOptions {
  academic_years: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
  }[];
  class_sections: {
    id: string;
    name: string;
    grade_level_id: string | null;
    academic_year_id: string | null;
    capacity: number | null;
  }[];
  academic_years_truncated: boolean;
  class_sections_truncated: boolean;
}

/** Pages of sections followed before the page reports that choices were cut short (20 x 100). */
const ROSTER_SECTION_PAGE_LIMIT = 20;

type RosterOptionsPage = Omit<RosterOptions, 'class_sections_truncated'> & {
  class_sections_next_cursor: string | null;
};

/** Grant-scoped choices for the resolved school (INV-AUTHZ-046); a section list cut at the page limit is reported. */
export async function fetchRosterOptions(
  organizationId: string,
  academicYearId?: string
): Promise<RosterOptions> {
  const base = {
    organization_id: organizationId,
    ...(academicYearId ? { academic_year_id: academicYearId } : {}),
  };
  let page = (await backendApi.get<RosterOptionsPage>(`${BASE}/options`, { params: base })).data;
  const first = page;
  const sections = [...page.class_sections];
  for (
    let pages = 1;
    page.class_sections_next_cursor && pages < ROSTER_SECTION_PAGE_LIMIT;
    pages += 1
  ) {
    const params = { ...base, sections_after: page.class_sections_next_cursor };
    page = (await backendApi.get<RosterOptionsPage>(`${BASE}/options`, { params })).data;
    sections.push(...page.class_sections);
  }
  return {
    academic_years: first.academic_years,
    academic_years_truncated: first.academic_years_truncated,
    class_sections: sections,
    class_sections_truncated: page.class_sections_next_cursor !== null,
  };
}

// ── Batch verdict (FR-002) ───────────────────────────────────────────────────

export type LearnerBatchVerdict = 'none' | LearnerBatchState;

export interface LearnerBatchOutcomeSummary {
  verdict: LearnerBatchVerdict;
  total: number;
  saved: number;
  attention: number;
  pending: number;
  /** True ONLY when the server says committed AND every item is committed. */
  fullyCommitted: boolean;
}

/**
 * FR-002: a batch is reported as committed only when every item committed. A
 * server `committed` state that disagrees with its own counts is downgraded to
 * completed-with-failures rather than shown as success.
 */
export function learnerBatchOutcomeOf(
  summary: LearnerBatchSummary | null | undefined
): LearnerBatchOutcomeSummary {
  if (!summary) {
    return { verdict: 'none', total: 0, saved: 0, attention: 0, pending: 0, fullyCommitted: false };
  }
  const c = summary.counts;
  const attention = c.rejected + c.conflicted + c.indeterminate + c.skipped_duplicate;
  const fullyCommitted =
    summary.state === 'committed' &&
    summary.total_items > 0 &&
    c.committed === summary.total_items &&
    c.pending === 0;
  const verdict: LearnerBatchVerdict =
    summary.state === 'committed' && !fullyCommitted ? 'completed_with_failures' : summary.state;
  return {
    verdict,
    total: summary.total_items,
    saved: c.committed,
    attention,
    pending: c.pending,
    fullyCommitted,
  };
}
