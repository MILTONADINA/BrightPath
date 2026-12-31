import { backendApi } from '@/lib/api/backendApi';
import { errorCode } from '@/lib/api/comm-safety';

const ROOT = '/university/governance/registration-policies';

export interface PolicyView {
  id: string;
  version: number;
  state: string;
  values: Record<string, unknown>;
}
export interface PolicyDraft extends PolicyView {
  reason: string;
  effective_from: string;
  effective_to: string;
  drafted_by_you: boolean;
}
export interface DraftPage {
  data: PolicyDraft[];
  head_id: string | null;
  head_state: string | null;
  next_cursor: number | null;
}
export interface ProgrammeKey {
  programme_key: string;
  name: string;
  code: string;
}

export const programmeKeys = async () =>
  (await backendApi.get<{ data: ProgrammeKey[] }>(`${ROOT}/programme-keys`)).data.data;

/** Null means the server says none is in force; every other failure throws. */
export const currentPolicy = async (family: string, programme_key: string) => {
  try {
    return (await backendApi.get<PolicyView>(`${ROOT}/${family}/current`, { params: { programme_key } })).data;
  } catch (error) {
    if (errorCode(error) === 'TERTIARY_POLICY_NOT_AVAILABLE') return null;
    throw error;
  }
};

export const policyDrafts = async (family: string, programme_key: string) =>
  (await backendApi.get<DraftPage>(`${ROOT}/${family}/drafts`, { params: { programme_key } })).data;

export const sendPolicy = (
  family: string,
  act: 'drafts' | 'publications' | 'withdrawals',
  body: object,
) => backendApi.post(`${ROOT}/${family}/${act}`, body);

export function failureText(error: unknown, fallback: string): string {
  const code = errorCode(error);
  if (code === 'RELEASE.OPERATION.DISABLED') return "This is not available in your school's release.";
  if (code === 'TERTIARY_POLICY_AUTHORITY_REFUSED' || code?.startsWith('APPROVER_')) {
    return 'You are not named to take this decision. Someone who is named must take it.';
  }
  if (code === 'TERTIARY_POLICY_CHANGED') return 'The policy changed. Reload and try again.';
  return code ? `${fallback} (${code})` : fallback;
}
