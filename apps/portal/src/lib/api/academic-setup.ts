/**
 * Feature 31 FR-001.a, FR-003.a and FR-005.b: what the academic set-up screens
 * pick from, the year they may create, and class teachers (FR-001.d).
 * Same-origin BFF through backendApi.
 */
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope, type CohortVersion, type VersionPage } from '@/lib/api/academic-versions';

/** The server's page maximum; a screen says so when more exist. */
export const SETUP_PAGE = 100;

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

export interface StaffChoice {
  id: string;
  display_name: string | null;
}

export async function fetchAcademicYears() {
  const { data } = await backendApi.get('/academic/calendar-years', { params: { limit: SETUP_PAGE } });
  return unwrapEnvelope<VersionPage<AcademicYear>>(data);
}

export async function createAcademicYear(body: {
  intent_id: string;
  name: string;
  start_date: string;
  end_date: string;
}) {
  const { data } = await backendApi.post('/academic/calendar-years', body);
  return unwrapEnvelope<AcademicYear>(data);
}

export async function fetchCohortChoices() {
  const { data } = await backendApi.get('/academic/cohorts', { params: { limit: SETUP_PAGE } });
  return unwrapEnvelope<VersionPage<CohortVersion>>(data);
}

export async function fetchStaffChoices(q: string) {
  const { data } = await backendApi.get('/academic/staff-choices', {
    params: { limit: SETUP_PAGE, ...(q ? { q } : {}) },
  });
  return unwrapEnvelope<VersionPage<StaffChoice>>(data);
}

export interface ClassTeacherSection {
  section_id: string;
  section_name: string;
  class_name: string | null;
  academic_year_name: string | null;
  teacher: { staff_id: string; display_name: string | null } | null;
}

export async function fetchClassTeachers(cursor: string | null) {
  const { data } = await backendApi.get('/academic/class-teachers', {
    params: { limit: SETUP_PAGE, ...(cursor ? { cursor } : {}) },
  });
  return unwrapEnvelope<VersionPage<ClassTeacherSection>>(data);
}

export async function assignClassTeacher(sectionId: string, staffId: string, intentId: string) {
  await backendApi.put(`/academic/class-teachers/${encodeURIComponent(sectionId)}`, {
    staff_id: staffId,
    intent_id: intentId,
  });
}

export async function clearClassTeacher(sectionId: string, intentId: string) {
  await backendApi.delete(`/academic/class-teachers/${encodeURIComponent(sectionId)}`, {
    params: { intent_id: intentId },
  });
}
