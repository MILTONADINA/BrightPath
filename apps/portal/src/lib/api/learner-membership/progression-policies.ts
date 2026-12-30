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
}
export interface PolicyPage {
  data: PolicyVersion[];
  next_cursor: number | null;
}

export async function fetchPolicyVersions(cursor?: number): Promise<PolicyPage> {
  const { data } = await backendApi.get<PolicyPage>('/progression/policy-versions', {
    params: cursor ? { cursor } : {},
  });
  return data;
}

export async function draftPolicyVersion(body: PolicyDraftBody): Promise<void> {
  await backendApi.post('/progression/policy-versions', body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
}

export async function approvePolicyVersion(
  id: string,
  body: PolicyRecordRefs & { intent_id: string; base_version_id: string | null },
): Promise<void> {
  await backendApi.post(`/progression/policy-versions/${encodeURIComponent(id)}/approve`, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
}
