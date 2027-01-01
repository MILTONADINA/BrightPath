/**
 * Duty assignments (boarding welfare, boarding placement, staff): history,
 * pickers and decisions. Every list is one server page; online only.
 */
import { backendApi } from './backendApi';
import { intentHeaders, readCustodyPage, type CustodyIntent } from '@/components/boarding/custody/custody-request';

export type AssignmentArea = 'welfare' | 'placement' | 'staff';

export interface AssignmentRow {
  id: string;
  effective_from: string;
  effective_to: string | null;
  prior_id: string | null;
  ending_at: string | null;
  who_name?: string | null;
  where_name?: string | null;
  dormitory_id?: string;
  staff_user_id?: string;
  capability?: string;
  employment_id?: string;
  kind?: string;
  target_id?: string;
}

export interface AssignmentOption {
  id: string;
  value: string;
  label: string;
}

const enc = encodeURIComponent;

const PATHS: Record<AssignmentArea, (schoolId: string) => string> = {
  welfare: (s) => `/boarding/schools/${enc(s)}/welfare-assignments`,
  placement: (s) => `/boarding/schools/${enc(s)}/placement-assignments`,
  staff: (s) => `/staff/schools/${enc(s)}/hr-assignments`,
};

export async function fetchAssignmentPage(area: AssignmentArea, schoolId: string, after?: string) {
  const response = await backendApi.get(PATHS[area](schoolId), {
    params: { limit: 25, ...(after ? { after } : {}) },
  });
  return readCustodyPage<AssignmentRow>(response);
}

export async function fetchAssignmentOptions(
  area: AssignmentArea,
  schoolId: string,
  query: { kind: string; employment_id?: string; after?: string },
) {
  const { after, ...rest } = query;
  const response = await backendApi.get(`${PATHS[area](schoolId)}/options`, {
    params: { ...rest, limit: 100, ...(after ? { after } : {}) },
  });
  return readCustodyPage<AssignmentOption>(response);
}

export async function decideAssignment(
  area: AssignmentArea,
  schoolId: string,
  body: Record<string, unknown>,
  intent: CustodyIntent,
): Promise<void> {
  await backendApi.post(
    `${PATHS[area](schoolId)}/decisions`,
    { ...body, intent_id: intent.intentId },
    intentHeaders(intent),
  );
}
