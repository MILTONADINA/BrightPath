/**
 * University API - the lists the supervision and examination screens pick from
 * (feature 77 FR-040). Each read names the school the session acts in.
 */
import { backendApi } from '../backendApi';
import type { KeysetPage } from './research-approvals';

export interface ActChoice {
  id: string;
  label: string;
}

export interface ActProject extends ActChoice {
  proposal_version: number;
}

const ROOT = '/university/research/acts';

async function page<T>(
  url: string,
  organizationId: string,
  cursor: string | null,
  extra: Record<string, string>
): Promise<KeysetPage<T>> {
  const params = { organization_id: organizationId, ...extra, ...(cursor ? { cursor } : {}) };
  return (await backendApi.get<KeysetPage<T>>(url, { params })).data;
}

export const fetchActProjects = (
  school: string,
  act: 'supervisor' | 'examination',
  cursor: string | null
) => page<ActProject>(`${ROOT}/projects`, school, cursor, { act });

export const fetchActPeople = (
  school: string,
  projectId: string,
  act: 'supervisor' | 'examiner',
  cursor: string | null
) => page<ActChoice>(`${ROOT}/${encodeURIComponent(projectId)}/people`, school, cursor, { act });

export const fetchActRecords = (
  school: string,
  projectId: string,
  kind: 'appointment' | 'interval' | 'defence' | 'source',
  cursor: string | null
) => page<ActChoice>(`${ROOT}/${encodeURIComponent(projectId)}/records`, school, cursor, { kind });
