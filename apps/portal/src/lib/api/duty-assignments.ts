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
  staff_name?: string | null;
  target_name?: string | null;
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

interface StaffOptionRow {
  staff_user_id: string;
  name: string;
  designation?: string | null;
}

/** The named approver's staff picker: this school's live staff only. */
export async function fetchStaffOptions(
  area: 'welfare' | 'placement',
  schoolId: string,
): Promise<Option[]> {
  const rows = await fetchAllRows<StaffOptionRow>(
    (after) =>
      backendApi.get(`${PATHS[area](schoolId)}/staff-options`, {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
    { maxRows: 1000, resource: 'Staff' },
  );
  return rows.map((row) => ({
    id: row.staff_user_id,
    label: [row.name, row.designation].filter(Boolean).join(' - '),
  }));
}

export async function fetchEmploymentOptions(schoolId: string): Promise<Option[]> {
  const rows = await fetchAllRows<Record<string, unknown>>(
    (after) => backendApi.get('/hr/employments', { params: { limit: 100, ...(after ? { after } : {}) } }),
    { maxRows: 1000, resource: 'Employments' },
  );
  return rows
    .filter((row) => row.organization_id === schoolId)
    .map((row) => {
      const name = typeof row.staff_name === 'string' ? row.staff_name : 'Name not recorded';
      return {
        id: String(row.id),
        label: `${name}, from ${String(row.effective_from ?? 'unknown date')}, ${String(row.status)}`,
      };
    });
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
