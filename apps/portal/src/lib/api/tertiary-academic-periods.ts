/** FR-002 (J094): academic period drafts and their second-person publication. */
import { backendApi } from './backendApi';

export const PERIOD_MODELS = ['semester', 'trimester', 'block', 'other'] as const;

export const PERIOD_DATES = [
  ['start_date', 'Start date'],
  ['end_date', 'End date'],
  ['registration_start', 'Registration opens'],
  ['registration_end', 'Registration closes'],
  ['add_drop_end', 'Add and drop closes'],
  ['mid_break_start', 'Mid-term break starts (optional)'],
  ['mid_break_end', 'Mid-term break ends (optional)'],
  ['exam_start', 'Examinations start'],
  ['exam_end', 'Examinations end'],
  ['result_publication_date', 'Results publication'],
  ['effective_from', 'This version applies from'],
] as const;

export type PeriodRequest = {
  intent_id: string;
  organization_id: string;
  period_key: string;
  base_version: number;
  model?: string;
  timezone?: string;
} & Partial<Record<(typeof PERIOD_DATES)[number][0], string>>;

export interface PeriodDraft {
  intent_id: string;
  period_key: string;
  payload: PeriodRequest;
  created_at: string;
}

const BASE = '/tertiary/academic-periods';

export async function listPeriodDrafts(organizationId: string, after?: string): Promise<{ items: PeriodDraft[]; next_cursor: string | null }> {
  const { data } = await backendApi.get(`${BASE}/drafts`, {
    params: { organization_id: organizationId, after },
  });
  return data;
}

export async function countPeriodVersions(periodKey: string, organizationId: string): Promise<number> {
  const { data } = await backendApi.get(`${BASE}/${encodeURIComponent(periodKey)}/versions`, {
    params: { organization_id: organizationId },
  });
  const versions: { version: number }[] = data.items;
  return versions[versions.length - 1]?.version ?? 0;
}

export async function draftPeriod(request: PeriodRequest): Promise<void> {
  await backendApi.post(`${BASE}/drafts`, request);
}

/** Publication sends back exactly the stored values of the draft. */
export async function publishPeriod(request: PeriodRequest): Promise<void> {
  await backendApi.post(`${BASE}/versions`, request);
}
