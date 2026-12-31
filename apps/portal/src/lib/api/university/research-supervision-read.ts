/**
 * University API - Research supervision reads (feature 77: FR-018, FR-022,
 * US-77.2).
 *
 * Calls only the NestJS backend through backendApi. Types mirror
 * backend/src/university/dto/university-research-supervision-read.dto.ts:
 *   - GET /university/research/supervision/assigned  (keyset paged, max 100)
 *   - GET /university/research/:id/supervision-capacity
 *
 * The capacity gauge never carries a default: a missing rule is RULE_MISSING and
 * an undecided capacity is CAPACITY_UNDECIDED, both with no capacity number.
 */

import { backendApi } from '../backendApi';

export const SUPERVISION_ASSIGNED_PAGE_DEFAULT = 25;
export const SUPERVISION_ASSIGNED_PAGE_MAX = 100;

export const SUPERVISION_CAPACITY_STATES = ['RULE_MISSING', 'CAPACITY_UNDECIDED', 'WITHIN_CAPACITY', 'AT_CAPACITY'] as const;
export type SupervisionCapacityState = (typeof SUPERVISION_CAPACITY_STATES)[number];

export interface ResearchAssignedProjectView {
  id: string;
  title: string;
  status: string | null;
  proposal_version: number;
  programme_id: string;
  relationship_role: 'supervisor' | 'co_supervisor';
  proposal_date: string | null;
  submission_date: string | null;
}

export interface ResearchAssignedProjectPage {
  items: ResearchAssignedProjectView[];
  limit: number;
  next_cursor: string | null;
  pagination: 'LIVE_KEYSET';
}

export interface ResearchSupervisionRuleView {
  id: string;
  version: number;
  capacity: number | null;
  valid_from: string;
  valid_to: string | null;
}

export interface ResearchSupervisionCapacityView {
  project_id: string;
  supervisor_id: string;
  state: SupervisionCapacityState;
  rule: ResearchSupervisionRuleView | null;
  active_count: number;
  remaining: number | null;
  conflicts: { declared_with_student: boolean };
  as_of: string;
}

function readHeaders(): Record<string, string> {
  return { 'X-Request-Id': crypto.randomUUID() };
}

export async function fetchAssignedSupervisionPage(
  cursor: string | null = null,
  limit = SUPERVISION_ASSIGNED_PAGE_DEFAULT,
): Promise<ResearchAssignedProjectPage> {
  const bounded = Math.min(Math.max(1, Math.trunc(limit)), SUPERVISION_ASSIGNED_PAGE_MAX);
  const response = await backendApi.get<ResearchAssignedProjectPage>('/university/research/supervision/assigned', {
    params: cursor ? { limit: bounded, cursor } : { limit: bounded },
    headers: readHeaders(),
  });
  const data = response.data;
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    limit: typeof data?.limit === 'number' ? data.limit : bounded,
    next_cursor: typeof data?.next_cursor === 'string' ? data.next_cursor : null,
    pagination: 'LIVE_KEYSET',
  };
}

/** Omit supervisorId for the caller's own gauge on a project they supervise. */
export async function fetchSupervisionCapacity(
  projectId: string,
  supervisorId?: string | null,
): Promise<ResearchSupervisionCapacityView> {
  const response = await backendApi.get<ResearchSupervisionCapacityView>(
    `/university/research/${encodeURIComponent(projectId)}/supervision-capacity`,
    { params: supervisorId ? { supervisor_id: supervisorId } : {}, headers: readHeaders() },
  );
  return response.data;
}
