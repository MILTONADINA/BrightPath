/**
 * Feature 31 FR-005.b (B1229): the lists the academic screens choose from.
 * GET /academic/calendar-years, GET /academic/assignments/staff-choices and
 * GET /academic/cohorts, one keyset page at a time.
 */
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope, type CohortVersion, type VersionPage } from './academic-versions';

export interface YearChoice {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  published_calendar: { id: string; version_no: number } | null;
}

export interface StaffChoice {
  id: string;
  staff_number: string;
  name: string;
}

const after = (cursor?: string) => ({ params: cursor ? { cursor } : {} });

export async function fetchYearChoices(cursor?: string) {
  const { data } = await backendApi.get('/academic/calendar-years', after(cursor));
  return unwrapEnvelope<VersionPage<YearChoice>>(data);
}

export async function fetchStaffChoices(cursor?: string) {
  const { data } = await backendApi.get('/academic/assignments/staff-choices', after(cursor));
  return unwrapEnvelope<VersionPage<StaffChoice>>(data);
}

export async function fetchCohortChoices(cursor?: string) {
  const { data } = await backendApi.get('/academic/cohorts', after(cursor));
  return unwrapEnvelope<VersionPage<CohortVersion>>(data);
}
