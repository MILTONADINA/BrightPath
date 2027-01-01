/** Feature 17: the people a caller may open an employment record for. */
import { backendApi } from './backendApi';
import type { HrExitState } from './hr-employments';

/** One staff member of a school the caller reads (GET /hr/employment-choices). */
export interface HrEmploymentChoice {
  staff_id: string;
  organization_id: string;
  school_name: string;
  display_name: string;
  employment: {
    id: string;
    current_version: number;
    effective_from: string | null;
    effective_to: string | null;
    exit: { id: string; state: HrExitState; effective_at: string } | null;
  } | null;
}

export async function listEmploymentChoices(
  cursor?: string,
  staffId?: string,
): Promise<{ data: HrEmploymentChoice[]; next_cursor: string | null }> {
  const { data } = await backendApi.get<{ data: HrEmploymentChoice[]; next_cursor: string | null }>(
    '/hr/employment-choices',
    { params: { ...(cursor ? { cursor } : {}), ...(staffId ? { staff_id: staffId } : {}) } },
  );
  return data;
}
