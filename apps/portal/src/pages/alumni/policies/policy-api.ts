import { backendApi } from '@/lib/api/backendApi';
import type { GovernedPage } from '@/components/governed/GovernedPager';
import type { Field, FieldValues } from '@/components/governed/FieldsDialog';

export interface PolicyReceipt {
  id: string;
  operation: string;
  version: number;
  values: Record<string, unknown>;
  reason: string;
  createdAt: string;
}

export const DISCLOSURE_PATH = '/alumni/directory-disclosure-policies';
export const COST_PATH = '/alumni/cost-owner-approvals';

export async function loadReceipts(path: string, cursor: string | null): Promise<GovernedPage<PolicyReceipt>> {
  const { data } = await backendApi.get<{ data: PolicyReceipt[]; nextCursor: string | null }>(path, {
    params: { limit: 100, ...(cursor ? { after: cursor } : {}) },
  });
  return { rows: data.data, next: data.nextCursor };
}

export const EVIDENCE_FIELDS: readonly Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidenceRef', label: 'Evidence reference' },
  { name: 'provenance', label: 'Provenance' },
];

export const evidence = (values: FieldValues, intentId: string) => ({
  intentId,
  reason: values.reason,
  evidenceRef: values.evidenceRef,
  provenance: values.provenance,
});

/** Latest version seen in a stream (0: none). The server refuses a stale one. */
export const latestVersion = (rows: PolicyReceipt[]): number =>
  rows.reduce((max, row) => Math.max(max, row.version), 0);
