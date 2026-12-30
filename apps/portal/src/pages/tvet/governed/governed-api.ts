import { backendApi } from '@/lib/api/backendApi';
import type { GovernedPage } from '@/components/governed/GovernedPager';
import type { FieldValues } from '@/components/governed/FieldsDialog';

export interface GovernedRequest {
  id: string;
  author_id: string;
  payload: Record<string, unknown>;
  decision: 'approve' | 'reject' | null;
}

export const QUALIFICATION_PATH = '/tvet/assessor-qualification-requests';
export const PLACEMENT_PATH = '/tvet/placement-record-requests';

export async function loadRequests(
  path: string, organizationId: string, cursor: string | null,
): Promise<GovernedPage<GovernedRequest>> {
  const read = (own?: 'true') =>
    backendApi.get<{ data: GovernedRequest[]; next_cursor: string | null }>(path, {
      params: { organization_id: organizationId, limit: 100, ...(cursor ? { after_id: cursor } : {}), ...(own ? { own } : {}) },
    });
  // Only a named approver reads everyone's requests; a drafter reads their own.
  const { data } = await read().catch((error: unknown) => {
    if ((error as { response?: { status?: number } })?.response?.status !== 403) throw error;
    return read('true');
  });
  return { rows: data.data, next: data.next_cursor };
}

export const DECISION_FIELDS = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence_ref', label: 'Evidence reference' },
] as const;

export const decisionBody = (values: FieldValues, intentId: string, organizationId: string) => ({
  intent_id: intentId,
  organization_id: organizationId,
  reason: values.reason,
  evidence_ref: values.evidence_ref,
});

type Row = Record<string, unknown>;

/** Choices from a server list (first 100), so no id is ever typed. */
export async function loadChoices(path: string, label: (row: Row) => string, params: { limit?: number } = { limit: 100 }) {
  const { data } = await backendApi.get<Row[] | { data: Row[] }>(path, { params });
  const rows = Array.isArray(data) ? data : data.data;
  return rows.map((row) => ({ value: String(row.id), label: label(row) }));
}

export const words = (...parts: unknown[]) => parts.filter((p) => typeof p === 'string' && p).join(' ');
