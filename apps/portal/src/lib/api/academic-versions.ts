/**
 * Feature 31 academic structure versions (US-31.1): school calendars
 * (BP-ACADEMIC-CALENDAR-001, FR-003/FR-004), cohorts (BP-ACADEMIC-COHORT-001,
 * FR-005) and staff subject/cohort assignments (BP-ACADEMIC-ASSIGNMENT-001,
 * FR-001/FR-002). Same-origin BFF through backendApi only.
 *
 * Every request and response mirrors backend/openapi.json on this tree
 * (Record-Boundary* DTOs). The server derives the school from the session; no
 * school id is sent. Every success body is the ResponseInterceptor envelope
 * `{ success, data }`, so each call unwraps it. Online-only: nothing is queued
 * or replayed in the background; a retry of one action reuses its intent id,
 * which the server answers with the first outcome.
 */
import { backendApi } from '@/lib/backend-api';
import { API_OPERATIONS } from '@brightpath/shared/api';

export interface CalendarTerm {
  term_no: number;
  label: string;
  starts_on: string;
  ends_on: string;
}

export interface CalendarVersion {
  id: string;
  academic_year_id: string;
  version_no: number;
  status: 'draft' | 'published' | 'superseded';
  published_at?: string | null;
  terms: CalendarTerm[];
}

export interface CalendarDraftError {
  code: 'NO_TERMS' | 'TERM_NO_DUPLICATE' | 'TERM_DATES_REVERSED' | 'TERM_OUTSIDE_YEAR' | 'TERMS_OVERLAP';
  term_no: number | null;
  other_term_no?: number;
}

export interface CohortVersion {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: 'published' | 'superseded';
  published_at: string;
}

export interface AssignmentVersion {
  id: string;
  assignment_key: string;
  version_no: number;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to?: string | null;
  status: 'published' | 'superseded';
  published_at: string;
}

export interface VersionPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor?: string | null };
}

/** The ResponseInterceptor envelope `{ success, data }`; a bare body passes through. */
export function unwrapEnvelope<T>(body: unknown): T {
  if (typeof body === 'object' && body !== null && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** A fresh intent per user action (the DTOs require a UUID); reused on retry. */
export function newAcademicIntentId(): string {
  return crypto.randomUUID();
}

export async function fetchCalendarVersions(academicYearId: string) {
  const { data } = await backendApi.get('/academic/calendars', {
    params: { academic_year_id: academicYearId, limit: 50 },
  });
  return unwrapEnvelope<VersionPage<CalendarVersion>>(data);
}

export async function draftCalendar(body: {
  intent_id: string;
  academic_year_id: string;
  terms: CalendarTerm[];
}) {
  const { data } = await backendApi.post('/academic/calendars', body);
  return unwrapEnvelope<CalendarVersion>(data);
}

export async function fetchCalendarValidation(versionId: string) {
  const { data } = await backendApi.get(`/academic/calendars/${encodeURIComponent(versionId)}/validation`);
  return unwrapEnvelope<{ id: string; status: string; errors: CalendarDraftError[] }>(data);
}

export async function publishCalendar(
  versionId: string,
  body: { intent_id: string; supersedes_version_id?: string },
) {
  const { data } = await backendApi.post(`/academic/calendars/${encodeURIComponent(versionId)}/publish`, body);
  return unwrapEnvelope<CalendarVersion>(data);
}

export async function fetchCohorts(calendarVersionId?: string) {
  const { data } = await backendApi.get('/academic/cohorts', {
    params: { limit: 50, ...(calendarVersionId ? { calendar_version_id: calendarVersionId } : {}) },
  });
  return unwrapEnvelope<VersionPage<CohortVersion>>(data);
}

export async function publishCohort(body: {
  intent_id: string;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
}) {
  const { data } = await backendApi.post('/academic/cohorts', body);
  return unwrapEnvelope<CohortVersion>(data);
}

export async function fetchAssignments(staffId?: string) {
  const { data } = await backendApi.get('/academic/assignments', {
    params: { limit: 50, ...(staffId ? { staff_id: staffId } : {}) },
  });
  return unwrapEnvelope<VersionPage<AssignmentVersion>>(data);
}

export async function publishAssignment(body: {
  intent_id: string;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to?: string;
}) {
  const { data } = await backendApi.post('/academic/assignments', body);
  return unwrapEnvelope<AssignmentVersion>(data);
}

export async function supersedeCohort(cohortKey: string, body: Parameters<typeof publishCohort>[0] & {
  base_version_no: number;
}) {
  const operation = API_OPERATIONS.AcademicCohortVersionController_supersede;
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path.replace('/api/v1', '').replace('{cohortKey}', encodeURIComponent(cohortKey)),
    data: body,
  });
  return unwrapEnvelope<CohortVersion>(data);
}

export async function supersedeAssignment(assignmentKey: string, body:
  Omit<Parameters<typeof publishAssignment>[0], 'staff_id'> & { base_version_no: number },
) {
  const operation = API_OPERATIONS.AcademicAssignmentVersionController_supersede;
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path.replace('/api/v1', '').replace('{assignmentKey}', encodeURIComponent(assignmentKey)),
    data: body,
  });
  return unwrapEnvelope<AssignmentVersion>(data);
}

export async function endAssignment(assignmentKey: string, body: {
  intent_id: string; base_version_no: number; effective_to: string;
}) {
  const operation = API_OPERATIONS.AcademicAssignmentVersionController_end;
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path.replace('/api/v1', '').replace('{assignmentKey}', encodeURIComponent(assignmentKey)),
    data: body,
  });
  return unwrapEnvelope<AssignmentVersion>(data);
}

export type AcademicFailureKind =
  | 'offline'
  | 'denied'
  | 'disabled'
  | 'not_found'
  | 'conflict'
  | 'refused'
  | 'unavailable'
  | 'validation'
  | 'server';

export interface AcademicFailure {
  kind: AcademicFailureKind;
  code: string | null;
  message: string;
  requestId: string | null;
  draftErrors: CalendarDraftError[];
}

type ErrorBody = {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string; request_id?: string; details?: { errors?: CalendarDraftError[] } };
};

/** Classifies by the canonical envelope `{ error: { code } }`, never by status alone. */
export function academicFailure(error: unknown): AcademicFailure {
  const response = (error as { response?: { status?: number; data?: ErrorBody; headers?: Record<string, string> } })
    ?.response;
  if (!response) {
    return { kind: 'offline', code: null, message: 'No answer from the server. Nothing was confirmed.', requestId: null, draftErrors: [] };
  }
  const body = response.data ?? {};
  const code = body.error?.code ?? body.code ?? null;
  const message = body.error?.message ?? body.message ?? 'The request was not completed.';
  const requestId = body.error?.request_id ?? response.headers?.['x-request-id'] ?? null;
  const draftErrors = body.error?.details?.errors ?? [];
  return { kind: failureKind(code, response.status ?? 0), code, message, requestId, draftErrors };
}

function failureKind(code: string | null, status: number): AcademicFailureKind {
  if (code === 'RELEASE.OPERATION.DISABLED') return 'disabled';
  if (code === 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE') return 'unavailable';
  // Only a stale base version means another editor changed the record.
  if (code === 'ACADEMIC_VERSION_STALE') return 'conflict';
  if (status === 401 || status === 403) return 'denied';
  if (status === 404) return 'not_found';
  if (status === 409) return 'refused';
  if (status === 400 || status === 422) return 'validation';
  return 'server';
}
