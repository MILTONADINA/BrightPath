import { backendApi } from '@/lib/api/backend-api-client';

const root = '/finance/operation-decisions';

export const OPERATIONS = ['COLLECTION', 'REFUND', 'PAYOUT', 'MANDATE', 'TOKENIZE', 'PROMPT'];

/** The exact provider ids the money gates match. */
export const PROVIDERS = ['mpesa', 'mtn', 'airtel', 'stripe', 'paystack', 'flutterwave'];

export interface Terms {
  organization_id: string;
  operation: string;
  provider: string;
  product_version: string;
  account_ref: string;
  environment: string;
  country: string;
  currency?: string | null;
  valid_from: string;
  valid_to: string;
}
export interface Draft extends Terms {
  id: string;
  published_at: string | null;
  drafted_by_me: boolean;
  drafter_name: string | null;
  evidence_digest: string;
  created_at: string;
}
export interface Decision extends Terms {
  id: string;
  revoked_at: string | null;
  revocation_reason: string | null;
}
export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}
export interface School {
  id: string;
  name: string;
}

const read = async <T,>(url: string, after: string | null) =>
  (await backendApi.get<Page<T>>(url, { params: { limit: 25, ...(after ? { cursor: after } : {}) } })).data;

export const providerDecisionsApi = {
  schools: async () => (await backendApi.get<{ items: School[] }>(`${root}/school-options`)).data.items,
  drafts: (after: string | null) => read<Draft>(`${root}/drafts`, after),
  decisions: (after: string | null) => read<Decision>(root, after),
  draft: (body: Record<string, unknown>) => backendApi.post(`${root}/drafts`, body),
  publish: (id: string) => backendApi.post(`${root}/drafts/${id}/publication`),
  revoke: (id: string, reason: string) => backendApi.post(`${root}/${id}/revocation`, { reason }),
};

/** SHA-256 of the approval evidence text; the text itself is never sent. */
export async function evidenceDigest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
