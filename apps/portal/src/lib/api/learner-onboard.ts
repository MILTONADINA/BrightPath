/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1): single-learner onboarding.
 *
 * Mirrors backend/src/learner-onboard (LearnerOnboardController, LearnerOnboardDto,
 * LearnerOnboardResultDto) and the published cohort read of
 * backend/src/academic-versions (AcademicCohortVersionController.list). Every call
 * goes through the authenticated `backendApi` client (same-origin /api BFF); nothing
 * here reaches Supabase. The school is the path parameter; the body carries the
 * minimum data set only (no national id, health, photo, address, guardian, payer,
 * login or notification field).
 *
 * `validate` is the no-effect pass; `commit` carries one intent id per user intent,
 * sent as the body `intent_id` and the `Idempotency-Key` header, so a lost answer is
 * retried under the same intent and never acts twice.
 */
import { backendApi } from './backendApi';

export const LEARNER_ONBOARD_GENDERS = ['male', 'female', 'other', 'prefer_not_to_say'] as const;
export type LearnerOnboardGender = (typeof LEARNER_ONBOARD_GENDERS)[number];
export type LearnerOnboardMode = 'validate' | 'commit';

export interface LearnerOnboardInput {
  mode: LearnerOnboardMode;
  learner_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  date_of_birth: string;
  gender: LearnerOnboardGender;
  cohort_version_id: string;
  effective_from: string;
  intent_id?: string;
}

export interface LearnerOnboardMembership {
  id: string;
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  calendar_version_id: string;
  effective_from: string;
  status: string;
  prerequisite_record_id: string;
  intent_id: string;
  created_at: string;
}

export interface LearnerOnboardResult {
  mode: LearnerOnboardMode;
  outcome: 'VALID' | 'CREATED' | 'RECONCILED' | 'REPLAYED';
  learner_action?: 'CREATE' | 'RECONCILE';
  learner_id: string | null;
  membership?: LearnerOnboardMembership;
}

/** RecordBoundaryCohortViewDto: one published cohort version of this school. */
export interface PublishedCohort {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: string;
  published_at: string;
}

interface CohortPage {
  data: PublishedCohort[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/** Pages followed before the list reports it was cut short (10 x 100 cohorts). */
const COHORT_PAGE_LIMIT = 10;

export function newLearnerOnboardIntentId(): string {
  return crypto.randomUUID();
}

export async function onboardLearner(
  organizationId: string,
  input: LearnerOnboardInput,
): Promise<LearnerOnboardResult> {
  const headers = input.intent_id ? { 'Idempotency-Key': input.intent_id } : undefined;
  const { data } = await backendApi.post<LearnerOnboardResult>(
    `/schools/${encodeURIComponent(organizationId)}/learner-onboarding`,
    input,
    { headers },
  );
  return data;
}

/** GET /academic/cohorts: published cohort versions of the session's school, cursor-paged. */
export async function listPublishedCohorts(): Promise<{ cohorts: PublishedCohort[]; truncated: boolean }> {
  const cohorts: PublishedCohort[] = [];
  let cursor: string | null = null;
  for (let pages = 0; pages < COHORT_PAGE_LIMIT; pages += 1) {
    const params: { limit: number; cursor?: string } = cursor ? { limit: 100, cursor } : { limit: 100 };
    const { data } = await backendApi.get<CohortPage>('/academic/cohorts', { params });
    cohorts.push(...data.data);
    cursor = data.meta.hasMore ? data.meta.nextCursor : null;
    if (!cursor) return { cohorts, truncated: false };
  }
  return { cohorts, truncated: true };
}

/** The stable refusal code of a failed call, or null (a transport failure has none). */
export function learnerOnboardErrorCode(error: unknown): { code: string | null; status: number | null } {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  if (!response) return { code: null, status: null };
  const body = response.data as
    | { code?: unknown; error?: { code?: unknown }; message?: { code?: unknown } }
    | undefined;
  const raw = body?.error?.code ?? body?.code ?? body?.message?.code;
  return { code: typeof raw === 'string' ? raw : null, status: response.status ?? null };
}
