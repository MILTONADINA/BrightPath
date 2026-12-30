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

async function fetchChoicePage<T>(path: string, cursor?: string) {
  const { data } = await backendApi.get(path, { params: cursor ? { cursor } : {} });
  return unwrapEnvelope<VersionPage<T>>(data);
}

export const fetchYearChoices = (cursor?: string) =>
  fetchChoicePage<YearChoice>('/academic/calendar-years', cursor);

export const fetchStaffChoices = (cursor?: string) =>
  fetchChoicePage<StaffChoice>('/academic/assignments/staff-choices', cursor);

export const fetchCohortChoices = (cursor?: string) =>
  fetchChoicePage<CohortVersion>('/academic/cohorts', cursor);
