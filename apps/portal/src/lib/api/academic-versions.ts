/**
 * Academic version API (BP-ACADEMIC-CALENDAR/COHORT/ASSIGNMENT-001, FR-001/003/005).
 * Thin typed wrappers over the NestJS routes under /academic-versions. Every
 * mutation carries a client intent_id; the backend is the authority for scope,
 * draft/publish rules and overlaps.
 */
import { backendApi } from './backendApi';

export type VersionStatus = 'draft' | 'published' | 'superseded';

export interface CalendarTerm {
  term_no: number;
  label: string;
  starts_on: string;
  ends_on: string;
}

export interface CalendarVersion {
  id: string;
  organization_id: string;
  academic_year_id: string;
  version_no: number;
  status: VersionStatus;
  published_at: string | null;
  terms: CalendarTerm[];
}

export interface CohortVersion {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: VersionStatus;
  published_at: string | null;
}

export interface AssignmentVersion {
  id: string;
  assignment_key: string;
  version_no: number;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to: string | null;
  status: VersionStatus;
  published_at: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CohortBody {
  intent_id: string;
  organization_id: string;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
}

export interface AssignmentBody {
  intent_id: string;
  organization_id: string;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to?: string;
}

const BASE = '/academic-versions';

export const academicVersionsApi = {
  createCalendarDraft: (body: {
    intent_id: string;
    organization_id: string;
    academic_year_id: string;
    terms: CalendarTerm[];
  }) => backendApi.post<CalendarVersion>(`${BASE}/calendars`, body).then((r) => r.data),
  publishCalendar: (id: string, body: { intent_id: string; organization_id: string }) =>
    backendApi.post<CalendarVersion>(`${BASE}/calendars/${id}/publish`, body).then((r) => r.data),
  listCalendars: (organizationId: string, academicYearId: string) =>
    backendApi
      .get<Page<CalendarVersion>>(`${BASE}/calendars`, {
        params: { organization_id: organizationId, academic_year_id: academicYearId, limit: 100 },
      })
      .then((r) => r.data),

  createCohort: (body: CohortBody) =>
    backendApi.post<CohortVersion>(`${BASE}/cohorts`, body).then((r) => r.data),
  supersedeCohort: (cohortKey: string, body: CohortBody) =>
    backendApi
      .post<CohortVersion>(`${BASE}/cohorts/${cohortKey}/versions`, body)
      .then((r) => r.data),
  publishCohort: (cohortKey: string, versionId: string, organizationId: string) =>
    backendApi
      .post<CohortVersion>(`${BASE}/cohorts/${cohortKey}/versions/${versionId}/publish`, {
        organization_id: organizationId,
      })
      .then((r) => r.data),
  cohortHistory: (cohortKey: string, organizationId: string) =>
    backendApi
      .get<Page<CohortVersion>>(`${BASE}/cohorts/${cohortKey}/history`, {
        params: { organization_id: organizationId, limit: 100 },
      })
      .then((r) => r.data),

  createAssignment: (body: AssignmentBody) =>
    backendApi.post<AssignmentVersion>(`${BASE}/assignments`, body).then((r) => r.data),
  supersedeAssignment: (assignmentKey: string, body: AssignmentBody) =>
    backendApi
      .post<AssignmentVersion>(`${BASE}/assignments/${assignmentKey}/versions`, body)
      .then((r) => r.data),
  assignmentHistory: (assignmentKey: string, organizationId: string) =>
    backendApi
      .get<Page<AssignmentVersion>>(`${BASE}/assignments/${assignmentKey}/history`, {
        params: { organization_id: organizationId, limit: 100 },
      })
      .then((r) => r.data),
};

/**
 * The stable backend error code (for example academic.cohort_draft_pending), or a
 * generic label. Codes are shown to editors; no protected identifiers are logged.
 */
export function academicVersionErrorCode(error: unknown): string {
  const response = (error as { response?: { data?: unknown } })?.response;
  const data = response?.data as { message?: unknown; error?: { code?: unknown } } | undefined;
  const code = data?.error?.code ?? data?.message;
  if (typeof code === 'string' && /^academic\.[a-z_]+$/.test(code)) return code;
  if (Array.isArray(code) && typeof code[0] === 'string') return code[0];
  return 'academic.request_failed';
}

/** A fresh client intent id for one user action (retries reuse the same id). */
export function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * Intent id bound to one payload. A retry of the same payload (after a lost
 * response) reuses the id so the backend returns the same effect; an edited
 * payload gets a new id. Clear the cache after success.
 */
export function intentForPayload(
  cache: { current: { key: string; id: string } | null },
  payload: unknown
): string {
  const key = JSON.stringify(payload);
  if (cache.current?.key !== key) cache.current = { key, id: newIntentId() };
  return cache.current.id;
}
