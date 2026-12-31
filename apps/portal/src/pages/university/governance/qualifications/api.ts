import { withStepUp } from '@/lib/web-session/step-up-broker';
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
/** One published course rule; `prerequisites` are the codes it can waive. */
export interface RuleChoice extends Choice {
  course_key: string;
  prerequisites: string[];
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
  /** Waivers: the course it is for; empty in the other families. */
  rule_course_key: string;
  version: number;
  state: string;
  effective_to: string;
  reason: string;
}

const get = async <T>(path: string, params?: object): Promise<T> =>
  (await backendApi.get<T>(`${ROOT}/${path}`, { params })).data;

async function allPages<T>(path: string, params: object) {
  const data: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await get<{ data: T[]; next_cursor: string | null }>(path, {
      ...params, limit: 100, cursor,
    });
    data.push(...page.data);
    cursor = page.next_cursor ?? undefined;
    if (cursor && seen.has(cursor)) throw new Error('Repeated qualification page');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return { data };
}

export const programmes = () => allPages<Choice>('programmes', {});
export const subjects = (family: FamilyId) => allPages<Choice>(`${family}/subjects`, {});
export const evidenceChoices = (family: FamilyId, programme_id: string, subject_id: string) =>
  allPages<Choice>(`${family}/subjects`, { programme_id, subject_id });
export const waiverRules = (programme_id: string) =>
  allPages<RuleChoice>('prerequisite_waiver/subjects', { programme_id });
export const drafts = (family: FamilyId, programme_id: string) =>
  get<DraftPage>(`${family}/drafts`, { programme_id });
export const facts = (family: FamilyId, programme_id: string, subject_id: string) =>
  allPages<Fact>(`${family}/facts`, { programme_id, subject_id });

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
  withStepUp('SCHOOL_DUTY', () => backendApi.post(`${ROOT}/${family}/${act}`, body));
