import { backendApi } from '@/lib/api/backendApi';
import { errorCode } from '@/lib/api/comm-safety';

const ROOT = '/university/governance/qualifications';

export type FamilyId =
  'lecturer_qualification' | 'delivery_provider' | 'achievement' | 'prerequisite_waiver';

export const FAMILIES: ReadonlyArray<{ id: FamilyId; label: string; person: string }> = [
  { id: 'lecturer_qualification', label: 'Lecturer qualifications', person: 'Lecturer' },
  { id: 'delivery_provider', label: 'Delivery providers', person: 'Provider' },
  { id: 'achievement', label: 'Prior achievement', person: 'Student' },
  { id: 'prerequisite_waiver', label: 'Prerequisite waivers', person: 'Student' },
];

export interface Choice {
  id: string;
  label: string;
}
export interface ChoicePage {
  data: Choice[];
  next_cursor: string | null;
}
export interface PolicyView {
  id: string;
  version: number;
  codes: string[];
  effective_from: string;
  effective_to: string;
}
export interface PolicyDraft extends PolicyView {
  reason: string;
  drafted_by_you: boolean;
  publishable: boolean;
}
export interface DraftPage {
  data: PolicyDraft[];
  head_id: string | null;
  next_cursor: string | null;
}
export interface Fact {
  id: string;
  subject_id: string;
  criterion: string;
  version: number;
  state: string;
  effective_to: string;
  reason: string;
}

const get = async <T>(path: string, params?: object): Promise<T> =>
  (await backendApi.get<T>(`${ROOT}/${path}`, { params })).data;

export const programmes = () => get<ChoicePage>('programmes', { limit: 100 });
export const subjects = (family: FamilyId) => get<ChoicePage>(`${family}/subjects`, { limit: 100 });
export const drafts = (family: FamilyId, programme_id: string) =>
  get<DraftPage>(`${family}/drafts`, { programme_id });
export const facts = (family: FamilyId, programme_id: string, subject_id: string) =>
  get<{ data: Fact[]; next_cursor: string | null }>(`${family}/facts`, {
    programme_id,
    subject_id,
    limit: 100,
  });

/** Null means the server says none is in force; every other failure throws. */
export const currentPolicy = async (family: FamilyId, programme_id: string) => {
  try {
    return await get<PolicyView>(`${family}/current`, { programme_id });
  } catch (error) {
    if (errorCode(error) === 'QUALIFICATION_POLICY_NOT_FOUND') return null;
    throw error;
  }
};

export const send = (family: FamilyId, act: 'drafts' | 'publications' | 'facts', body: object) =>
  backendApi.post(`${ROOT}/${family}/${act}`, body);
