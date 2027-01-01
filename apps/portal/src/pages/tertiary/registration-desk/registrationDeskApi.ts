/** Same-origin calls of the registration screen (feature 88 FR-003/005/026). */
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

export type ChoiceKind = 'learners' | 'academic-years' | 'offerings';
export interface Choice {
  id: string;
  label: string;
  semester?: number;
}
export interface ChoicePage {
  items: Choice[];
  page: number;
  hasMore: boolean;
}

export interface Proposal {
  student_id: string;
  academic_year_id: string;
  semester: number;
  offering_ids: string[];
}
export interface Evaluation {
  eligible: boolean;
  membership_version: number;
  validated_versions: { catalogue: number; achievement: number; timetable: number };
  offerings: { offering_id: string; failing: string[] }[];
}
export type Submission = Proposal & {
  intent_id: string;
  base_version: number;
  all_or_none: boolean;
  validated_versions: Evaluation['validated_versions'];
};
export interface Saved {
  status: 'committed' | 'partial' | 'replayed';
  aggregate_id: string;
  complete: boolean;
  course_outcomes: { offering_id: string; outcome: string; reason: string | null }[];
}

export async function fetchChoices(params: {
  schoolId: string;
  kind: ChoiceKind;
  academicYearId?: string;
  page: number;
}): Promise<ChoicePage> {
  const { data } = await backendApi.get('/tertiary/registration-choices', { params });
  return unwrapEnvelope<ChoicePage>(data);
}

export async function evaluateRegistration(body: Proposal): Promise<Evaluation> {
  const { data } = await backendApi.post('/tertiary/registrations/evaluate', body);
  return unwrapEnvelope<Evaluation>(data);
}

export async function submitRegistration(body: Submission): Promise<Saved> {
  const { data } = await backendApi.post('/tertiary/registrations/submit', body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return unwrapEnvelope<Saved>(data);
}
