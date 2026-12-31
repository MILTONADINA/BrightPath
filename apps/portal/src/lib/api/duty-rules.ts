/**
 * School duty-conflict rule calls (feature 82 FR-015, FR-016), over the
 * published /access/duty-rules/school operations. Tenant and actor come from
 * the session.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export interface DutyPair {
  operation_a: string;
  operation_b: string;
}
export interface DutyRuleDraft {
  id: string;
  base_version: number;
  pairs: DutyPair[];
  reason: string;
  drafted_by: string;
  drafted_at: string;
  approval: { approved_by: string } | null;
  publication: { version_no: number } | null;
}
export interface DutyRuleDraftPage {
  current_version: number;
  items: DutyRuleDraft[];
  next_cursor: string | null;
}

const BASE = '/access/duty-rules/school/drafts';
const draftPath = (id: string, step: string) => `${BASE}/${encodeURIComponent(id)}/${step}`;

export async function fetchDutyRuleDrafts(
  school: string,
  cursor?: string
): Promise<DutyRuleDraftPage> {
  const { data } = await backendApi.get<DutyRuleDraftPage>(BASE, {
    params: { organization_id: school, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function draftDutyRules(body: {
  organization_id: string;
  intent_id: string;
  base_version: number;
  reason: string;
  pairs: DutyPair[];
}): Promise<void> {
  await backendApi.post(BASE, body);
}

export async function approveDutyDraft(
  draftId: string,
  school: string,
  intentId: string
): Promise<void> {
  await backendApi.post(draftPath(draftId, 'approvals'), {
    organization_id: school,
    intent_id: intentId,
  });
}

export async function publishDutyDraft(
  draftId: string,
  school: string,
  intentId: string
): Promise<void> {
  await backendApi.post(draftPath(draftId, 'publications'), {
    organization_id: school,
    intent_id: intentId,
  });
}
