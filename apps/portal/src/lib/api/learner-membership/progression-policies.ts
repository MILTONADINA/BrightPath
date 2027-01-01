/**
 * Progression policy versions (feature 22 FR-012), over the published
 * /progression/policy-versions operations. Tenant, school, drafter and approver
 * are taken by the server from the session.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export interface PolicyRecordRefs {
  reason_ref: string;
  evidence_ref: string;
  provenance_ref: string;
}
export interface PolicyDraftBody extends PolicyRecordRefs {
  intent_id: string;
  effective_from: string;
  effective_to: string | null;
  rule_ref: string;
  required_evidence: string[];
  notice_ref: string;
  appeal_ref: string;
}
export interface PolicyVersion {
  id: string;
  version: number;
  status: 'draft' | 'approved' | 'superseded';
  effective_from: string;
  effective_to: string | null;
  rule_ref: string;
  notice_ref: string | null;
  appeal_ref: string | null;
  required_evidence: string[];
}
export interface PolicyPage {
  data: PolicyVersion[];
  next_cursor: number | null;
  complete: boolean;
}

async function page(cursor?: number): Promise<PolicyPage> {
  const { data } = await backendApi.get<PolicyPage>('/progression/policy-versions', {
    params: cursor ? { cursor } : {},
  });
  return data;
}

export async function draftPolicyVersion(body: PolicyDraftBody, signal: AbortSignal): Promise<void> {
  await backendApi.post('/progression/policy-versions', body, {
    headers: { 'Idempotency-Key': body.intent_id },
    signal,
  });
}

export async function approvePolicyVersion(
  id: string,
  body: PolicyRecordRefs & { intent_id: string; base_version_id: string | null },
  signal: AbortSignal,
): Promise<void> {
  await backendApi.post(`/progression/policy-versions/${encodeURIComponent(id)}/approve`, body, {
    headers: { 'Idempotency-Key': body.intent_id },
    signal,
  });
}
// An approved base may be on a different page from the selected draft.
export async function fetchPolicyVersions(): Promise<PolicyPage> {
  const result = await page();
  while (result.next_cursor !== null) {
    const cursor = result.next_cursor;
    if (!cursor || result.data.length >= 10000) throw new Error('Incomplete policy list');
    const next = await page(cursor);
    if (next.next_cursor !== null && next.next_cursor <= cursor) throw new Error('Invalid policy cursor');
    result.data.push(...next.data);
    result.next_cursor = next.next_cursor;
    result.complete = next.complete;
  }
  if (!result.complete) throw new Error('Incomplete policy list');
  return result;
}
