/**
 * The acting school's own policy references (feature 22 FR-012 (f)): a rule, a
 * piece of evidence, a notice or an appeal route. They are added and listed,
 * never edited. A policy cites the `code`, which fits no other school.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export const REFERENCE_KINDS = ['rule', 'evidence', 'notice', 'appeal'] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

export interface PolicyReference {
  id: string;
  reference_no: number;
  kind: ReferenceKind;
  code: string;
  title: string;
  body: string;
  created_at: string;
}
export interface PolicyReferencePage {
  data: PolicyReference[];
  next_cursor: number | null;
  complete: boolean;
}
export interface NewPolicyReference {
  kind: ReferenceKind;
  title: string;
  body: string;
}

export async function fetchPolicyReferences(kind: ReferenceKind, cursor?: number): Promise<PolicyReferencePage> {
  const { data } = await backendApi.get<PolicyReferencePage>('/progression/policy-references', {
    params: { kind, limit: 50, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function addPolicyReference(
  body: NewPolicyReference & { intent_id: string },
  signal: AbortSignal,
): Promise<void> {
  await backendApi.post('/progression/policy-references', body, {
    headers: { 'Idempotency-Key': body.intent_id },
    signal,
  });
}
