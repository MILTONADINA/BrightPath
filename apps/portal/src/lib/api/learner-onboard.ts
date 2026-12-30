/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1): single-learner onboarding.
 *
 * Mirrors backend/src/learner-onboard (LearnerOnboardController, LearnerOnboardDto,
 * LearnerOnboardResultDto) and the published cohort read of
 * backend/src/academic-versions (AcademicCohortVersionController.list). Every call
 * goes through the authenticated `backendApi` client (same-origin /api BFF); nothing
 * here reaches Supabase. The school is the path parameter. The body carries exactly
 * the backend's field set (forbidNonWhitelisted): date of birth and sex are not part
 * of this contract, so they are never sent.
 *
 * `validate` is the no-effect pass; `commit` carries one intent id per user intent,
 * sent as the body `intent_id` and the `Idempotency-Key` header, so a lost answer is
 * retried under the same intent and never acts twice. Onboarding creates a learner
 * record only; placing the learner in a class is BP-ENROLMENT-CREATE-001.
 */
import { backendApi } from './backendApi';

export type LearnerOnboardMode = 'validate' | 'commit';

export interface LearnerOnboardInput {
  mode: LearnerOnboardMode;
  learner_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  cohort_version_id: string;
  effective_from: string;
  intent_id?: string;
}

export interface LearnerOnboardResult {
  mode: LearnerOnboardMode;
  outcome: 'VALID' | 'CREATED' | 'REPLAYED';
  learner_action?: 'CREATE';
  learner_id: string | null;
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

/** The body the backend accepts: only its declared fields, and only when set. */
function contractBody(input: LearnerOnboardInput): LearnerOnboardInput {
  const body: LearnerOnboardInput = {
    mode: input.mode,
    learner_number: input.learner_number,
    first_name: input.first_name,
    last_name: input.last_name,
    cohort_version_id: input.cohort_version_id,
    effective_from: input.effective_from,
  };
  if (input.middle_name !== undefined) body.middle_name = input.middle_name;
  if (input.intent_id !== undefined) body.intent_id = input.intent_id;
  return body;
}

export async function onboardLearner(
  organizationId: string,
  input: LearnerOnboardInput,
): Promise<LearnerOnboardResult> {
  const headers = input.intent_id ? { 'Idempotency-Key': input.intent_id } : undefined;
  const { data } = await backendApi.post<LearnerOnboardResult>(
    `/schools/${encodeURIComponent(organizationId)}/learner-onboarding`,
    contractBody(input),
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
