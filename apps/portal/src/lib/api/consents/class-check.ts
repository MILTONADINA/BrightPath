/**
 * Feature 83 FR-020 (J074): the consent check of one class. Yes or no per
 * learner and purpose; the server never sends a reason.
 */
import { backendApi } from '../backendApi';

export interface ConsentClass {
  id: string;
  name: string;
}
export interface ConsentLearnerAnswers {
  student_id: string;
  full_name: string;
  admission_number: string;
  answers: Array<{ purpose: string; consented: boolean }>;
}
export interface ConsentPage<T> {
  data: T[];
  next_cursor: string | null;
}

const base = (schoolId: string) => `/consents/schools/${encodeURIComponent(schoolId)}/class-check`;

export async function fetchConsentClasses(schoolId: string, cursor: string | null) {
  const { data } = await backendApi.get<ConsentPage<ConsentClass>>(`${base(schoolId)}/classes`, {
    params: cursor ? { cursor } : {},
  });
  return data;
}

export async function fetchConsentPurposes(schoolId: string) {
  const { data } = await backendApi.get<{ data: string[] }>(`${base(schoolId)}/purposes`);
  return data.data;
}

export async function checkClassConsents(
  schoolId: string,
  body: { class_section_id: string; purposes: string[]; cursor?: string },
) {
  const { data } = await backendApi.post<ConsentPage<ConsentLearnerAnswers>>(base(schoolId), body);
  return data;
}
