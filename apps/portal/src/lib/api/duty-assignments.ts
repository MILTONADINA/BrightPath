/**
 * Wave c2 duty assignments (boarding welfare, boarding placement, staff): the
 * history and decision routes, and the lists the pickers choose from. Only
 * routes published in backend/openapi.json. Online only; nothing is cached.
 */
import { backendApi } from './backendApi';
import { fetchAllNumberedRows } from './scheduling/numbered-pages';
import { fetchAllRows } from './pagination';
import { readCustodyPage } from '@/components/boarding/custody/custody-request';

export type AssignmentArea = 'welfare' | 'placement' | 'hr';
export type AssignmentAction = 'ISSUE' | 'CORRECT' | 'REVOKE';

export interface AssignmentRow {
  id: string;
  effective_from: string;
  effective_to: string | null;
  prior_id: string | null;
  ending_at: string | null;
  dormitory_id?: string;
  staff_user_id?: string;
  capability?: string;
  employment_id?: string;
  kind?: string;
  target_id?: string;
}

export interface Option {
  id: string;
  label: string;
}

const enc = encodeURIComponent;

const PATHS: Record<AssignmentArea, (schoolId: string) => string> = {
  welfare: (s) => `/boarding/schools/${enc(s)}/welfare-assignments`,
  placement: (s) => `/boarding/schools/${enc(s)}/placement-assignments`,
  hr: (s) => `/staff/schools/${enc(s)}/hr-assignments`,
};

export async function fetchAssignmentPage(area: AssignmentArea, schoolId: string, after?: string) {
  const response = await backendApi.get(PATHS[area](schoolId), {
    params: { limit: 25, ...(after ? { after } : {}) },
  });
  return readCustodyPage<AssignmentRow>(response);
}

export async function decideAssignment(
  area: AssignmentArea,
  schoolId: string,
  body: Record<string, unknown>,
  headers: { headers: Record<string, string> },
): Promise<void> {
  await backendApi.post(`${PATHS[area](schoolId)}/decisions`, body, headers);
}

interface StaffRow {
  id: string;
  user_id?: string | null;
  staff_number?: string | null;
  designation?: string | null;
  profiles?: { full_name?: string | null } | null;
}

/** Staff of the school, keyed by their sign-in account. */
export async function fetchStaffOptions(schoolId: string): Promise<Option[]> {
  const rows = await fetchAllNumberedRows<StaffRow>('/staff', { organizationId: schoolId });
  return rows
    .filter((row) => typeof row.user_id === 'string')
    .map((row) => ({
      id: row.user_id as string,
      label: [row.profiles?.full_name?.trim() || row.staff_number || 'Staff member', row.designation]
        .filter(Boolean)
        .join(' - '),
    }));
}

/** The employment list carries no person name: dates, status and a reference. */
export async function fetchEmploymentOptions(schoolId: string): Promise<Option[]> {
  const rows = await fetchAllRows<Record<string, unknown>>(
    (after) => backendApi.get('/hr/employments', { params: { limit: 100, ...(after ? { after } : {}) } }),
    { maxRows: 1000, resource: 'Employments' },
  );
  return rows
    .filter((row) => row.organization_id === schoolId)
    .map((row) => ({
      id: String(row.id),
      label: `From ${String(row.effective_from ?? 'unknown date')}, ${String(row.status)}, reference ${String(row.id).slice(0, 8)}`,
    }));
}

const TARGET_PATHS: Record<string, string> = {
  department: '/departments',
  class: '/classes',
  subject: '/academic/subjects',
};

export async function fetchTargetOptions(kind: string): Promise<Option[]> {
  const rows = await fetchAllNumberedRows<{ id: string; name?: string | null }>(TARGET_PATHS[kind]);
  return rows.map((row) => ({ id: row.id, label: row.name?.trim() || `Unnamed ${kind}` }));
}
