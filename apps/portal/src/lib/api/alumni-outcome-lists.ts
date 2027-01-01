/** Feature 49 FR-020: the paged lists the metric and cohort screens pick from. */
import { backendApi } from './backendApi';

const idem = (key: string) => ({ headers: { 'Idempotency-Key': key } });

export interface AlumniMetricOption {
  id: string;
  name: string;
  state: 'ACTIVE' | 'WITHDRAWN';
  version: number;
  kill_switch_engaged: boolean;
}

export interface AlumniCohortOption {
  id: string;
  purpose: 'RESEARCH' | 'REGULATORY';
  period_start: string;
  period_end: string;
  graduation_year_from: number;
  graduation_year_to: number;
}

export interface AlumniOptionPage<T> {
  data: T[];
  next_cursor: string | null;
}

async function optionPage<T>(url: string, orgId: string, after?: string): Promise<AlumniOptionPage<T>> {
  const { data } = await backendApi.get<AlumniOptionPage<T>>(url, {
    params: { organization_id: orgId, limit: 25, ...(after ? { after } : {}) },
  });
  return data;
}

export const listAlumniMetrics = (orgId: string, after?: string) =>
  optionPage<AlumniMetricOption>('/alumni/outcomes/metrics', orgId, after);

export const listAlumniCohorts = (orgId: string, after?: string) =>
  optionPage<AlumniCohortOption>('/alumni/outcomes/cohorts', orgId, after);

export interface AlumniFreezeCohortInput {
  purpose: 'RESEARCH' | 'REGULATORY';
  period_start: string;
  period_end: string;
  graduation_year_from: number;
  graduation_year_to: number;
  provenance_ref: string;
  selection_bias_note: string;
}

export async function freezeAlumniCohort(
  orgId: string, intentId: string, input: AlumniFreezeCohortInput,
): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(
    '/alumni/outcomes/cohorts',
    { ...input, organization_id: orgId, intent_id: intentId },
    idem(intentId),
  );
  return data;
}
