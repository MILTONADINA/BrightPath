/** STRUCT-PROG (J084): academic programme drafts and their publication. */
import { backendApi } from './backendApi';

export interface ProgrammeContent {
  code: string;
  name: string;
  program_type: string;
  duration_years: string;
  total_credits: number;
  description?: string | null;
  requirements?: string | null;
}

export interface ProgrammeDraft extends ProgrammeContent {
  id: string;
  programme_id: string;
  is_offered: boolean;
  effective_from: string;
  published_version_no: number | null;
}

export interface ProgrammeItem extends ProgrammeContent {
  id: string;
  version_no: number | null;
}

export interface ProgrammeDraftInput extends Omit<ProgrammeContent, 'description' | 'requirements'> {
  organization_id: string;
  programme_id?: string;
  department_id: string;
  is_offered: boolean;
  effective_from: string;
  base_version: number;
  reason: string;
}

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

const BASE = '/university/programmes';

export async function listProgrammes(organizationId: string): Promise<Page<ProgrammeItem>> {
  const { data } = await backendApi.get(BASE, { params: { organization_id: organizationId, limit: 100 } });
  return data;
}

export async function listProgrammeDrafts(
  organizationId: string,
  cursor?: string,
): Promise<Page<ProgrammeDraft>> {
  const { data } = await backendApi.get(`${BASE}/drafts`, {
    params: { organization_id: organizationId, limit: 25, cursor },
  });
  return data;
}

export async function draftProgramme(input: ProgrammeDraftInput, key: string): Promise<void> {
  await backendApi.post(`${BASE}/drafts`, input, { headers: { 'Idempotency-Key': key } });
}

export async function publishProgramme(draftId: string, organizationId: string, key: string): Promise<void> {
  await backendApi.post(
    `${BASE}/drafts/${encodeURIComponent(draftId)}/publish`,
    { organization_id: organizationId },
    { headers: { 'Idempotency-Key': key } },
  );
}
