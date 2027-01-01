import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';
import type { FieldValues } from '@/components/governed/FieldsDialog';

const ROOT = '/university/governance/research-policies';

export interface PolicyScope {
  organization_id: string;
  programme_id: string;
}

export interface PolicyDraft {
  id: string;
  version: number;
  values: object;
  expected_head_id: string | null;
  valid_from: string;
  valid_to: string | null;
  reason: string;
  drafted_by_me: boolean;
  publishable: boolean;
}

export type Scheduled = Pick<PolicyDraft, 'id' | 'version' | 'valid_from' | 'valid_to'>;

export interface PolicyHistoryEntry {
  id: string;
  version: number;
  action: 'publish' | 'withdraw';
  valid_from: string;
  valid_to: string | null;
  reason: string;
}

export interface DraftPage {
  history?: PolicyHistoryEntry[];
  scheduled: Scheduled | null;
  items: PolicyDraft[];
  head_id: string | null;
  next_before_revision: number | null;
}

export interface Programme {
  id: string;
  name: string;
  code: string;
}

export const EVIDENCE_FIELDS = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'reference', label: 'Evidence reference' },
  { name: 'provenance', label: 'Evidence provenance' },
] as const;

export const decision = (v: FieldValues, intentId: string) => ({
  intent_id: intentId,
  reason: v.reason,
  evidence: [{ reference: v.reference, provenance: v.provenance }],
});

/** Every programme of the school, one bounded page after another. */
export const loadProgrammes = (organizationId: string) =>
  fetchAllRows<Programme>(async (cursor) => {
    const { data } = await backendApi.get<{ items: Programme[]; next_cursor: string | null }>(
      `${ROOT}/programmes`,
      { params: { organization_id: organizationId, ...(cursor ? { cursor } : {}) } }
    );
    return {
      data: data.items,
      meta: { hasMore: !!data.next_cursor, nextCursor: data.next_cursor },
    };
  });

export const policyPath = (family: string) => `${ROOT}/${family}`;

export async function loadDrafts(family: string, scope: PolicyScope, before: number | null) {
  const params = { ...scope, ...(before ? { before_revision: before } : {}) };
  return (await backendApi.get<DraftPage>(`${policyPath(family)}/drafts`, { params })).data;
}
