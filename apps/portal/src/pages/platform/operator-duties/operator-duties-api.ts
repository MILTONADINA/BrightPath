/**
 * Features 55 and 94: the platform operator's signal snapshot and workflow
 * reads and evaluations. Every reference sent comes from one of these lists.
 */
import { isAxiosError } from 'axios';
import { backendApi } from '@/lib/api/backendApi';

export interface Page<T> {
  data: T[];
  meta: { hasMore: boolean; nextCursor: string | null };
}
export interface SchoolOption {
  organization_id: string;
  school_name: string;
  tenant_name: string;
}
export interface Evaluation {
  id: string;
  declaration_id: string;
  verdict: string;
  reachability_reason: string;
  created_at: string;
}
export interface TransitionRecord {
  id: string;
  transition_id: string;
  aggregate_type: string;
  result_version: string;
  intent_id: string;
  created_at: string;
}
export interface SignalSnapshot {
  signals: Array<{
    name: string;
    labels: Record<string, string>;
    count: number;
    sum: number;
    max: number;
    owner: string;
    runbook: string;
  }>;
  refused_total: number;
  budget_config_status: string;
}

const PAGE = 50;

async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const { data } = await backendApi.get(path, { params });
  const body = data as { success?: unknown; data?: unknown };
  return (body && typeof body === 'object' && 'success' in body ? body.data : body) as T;
}

const paged = <T>(path: string, cursor: string | null, extra: Record<string, unknown> = {}) =>
  get<Page<T>>(path, { limit: PAGE, ...extra, ...(cursor ? { cursor } : {}) });

export const fetchSignals = () => get<SignalSnapshot>('/ops/signals');
export const fetchSchools = (cursor: string | null) =>
  paged<SchoolOption>('/workflow-contract/schools', cursor);
export const fetchSubjects = (cursor: string | null) =>
  paged<{ transition_id: string }>('/workflow-contract/subjects', cursor);
export const fetchEvaluations = (school: string, cursor: string | null) =>
  paged<Evaluation>('/workflow-contract/admissions', cursor, { organization_id: school });
export const fetchRecords = (school: string, cursor: string | null) =>
  paged<TransitionRecord>('/workflow-contract/transition-records', cursor, {
    organization_id: school,
  });

/**
 * One intent per school and transition, held until the server answers success:
 * a lost answer, a refusal or an undone pick sends the same one again.
 */
const intents = new Map<string, string>();

function intentFor(school: string, subject: string): string {
  const key = `${school}|${subject}`;
  const held = intents.get(key) ?? crypto.randomUUID();
  intents.set(key, held);
  return held;
}

export async function evaluateSubject(school: string, subject: string): Promise<void> {
  const intentId = intentFor(school, subject);
  await backendApi.post(
    '/workflow-contract/admissions/entries',
    { intent_id: intentId, organization_id: school, subject_transition_id: subject },
    { headers: { 'Idempotency-Key': intentId } }
  );
  intents.delete(`${school}|${subject}`);
}

export function failureText(error: unknown): string {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 403)
    return 'Your account does not hold this operator duty, or the second factor was not completed.';
  if (status === 409)
    return 'This request was already used for something else. Reload and try again.';
  if (status === 503 || status === 404) return 'This operation is not enabled in this release.';
  return 'The request could not be confirmed. Try again; nothing is recorded twice.';
}
