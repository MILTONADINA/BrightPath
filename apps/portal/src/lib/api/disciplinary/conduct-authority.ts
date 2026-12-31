/**
 * Feature 60 FR-022 to FR-024: conduct purpose grants and safety assignments.
 * Every identifier a ceremony quotes is answered by a read, never typed.
 */
import { backendApi } from '../backendApi';
import type { ConductPartition } from './conduct';

const BASE = '/disciplinary/conduct';
const PAGE = 50;

export interface CeremonyMandate {
  authority_grant_id: string;
  authority_version: number;
  policy_version_id: string | null;
  mfa_required: boolean;
}

export interface PurposeGrantRow {
  id: string;
  principal_id: string;
  principal_name: string | null;
  partition: ConductPartition;
  reason_code: string;
  version: number;
  created_at: string;
  expires_at: string | null;
  withdrawn_at: string | null;
  renewed: boolean;
}

export type AssignmentCapability = 'conduct_safety_authority' | 'conduct_retention_operator';

export interface SafetyAssignmentRow {
  id: string;
  user_id: string;
  user_name: string | null;
  capability: AssignmentCapability;
  version: number;
  granted_at: string;
  revoked_at: string | null;
}

export interface Candidate {
  id: string;
  name: string;
}

interface Page<T> {
  data: T[];
  nextCursor: string | null;
}
export type PurposeGrantPage = Page<PurposeGrantRow> & { ceremony: CeremonyMandate | null };
export type SafetyAssignmentPage = Page<SafetyAssignmentRow> & {
  ceremonies: { safety: CeremonyMandate | null; retention: CeremonyMandate | null };
};

async function read<T>(schoolId: string, list: string, after: string | null): Promise<T> {
  const { data } = await backendApi.get<T>(`${BASE}/schools/${encodeURIComponent(schoolId)}/${list}`, {
    params: { limit: PAGE, ...(after ? { after } : {}) },
  });
  return data;
}

export const fetchPurposeGrants = (schoolId: string, after: string | null) =>
  read<PurposeGrantPage>(schoolId, 'purpose-grants', after);
export const fetchSafetyAssignments = (schoolId: string, after: string | null) =>
  read<SafetyAssignmentPage>(schoolId, 'safety-assignments', after);
export const fetchAuthorityCandidates = (schoolId: string, after: string | null) =>
  read<Page<Candidate>>(schoolId, 'authority-candidates', after);

export interface CeremonyBody {
  organization_id: string;
  intent_id: string;
  authority_grant_id: string;
  expected_authority_version: number;
  policy_version_id: string;
  expected_version: number;
  reason_code: string;
  principal_id?: string;
  partition?: ConductPartition;
  capability?: AssignmentCapability;
  expires_at?: string;
}

export type CeremonyStep =
  | { kind: 'purpose.issue' }
  | { kind: 'purpose.renew' | 'purpose.withdraw'; id: string }
  | { kind: 'assignment.appoint' }
  | { kind: 'assignment.revoke' | 'assignment.reinstate'; id: string };

function pathOf(step: CeremonyStep): string {
  switch (step.kind) {
    case 'purpose.issue':
      return `${BASE}/purpose-grants`;
    case 'purpose.renew':
      return `${BASE}/purpose-grants/${encodeURIComponent(step.id)}/renewals`;
    case 'purpose.withdraw':
      return `${BASE}/purpose-grants/${encodeURIComponent(step.id)}/withdrawals`;
    case 'assignment.appoint':
      return `${BASE}/safety-assignments`;
    case 'assignment.revoke':
      return `${BASE}/safety-assignments/${encodeURIComponent(step.id)}/revocations`;
    case 'assignment.reinstate':
      return `${BASE}/safety-assignments/${encodeURIComponent(step.id)}/reinstatements`;
  }
}

export async function runCeremony(step: CeremonyStep, body: CeremonyBody): Promise<void> {
  await backendApi.post(pathOf(step), body, { headers: { 'Idempotency-Key': body.intent_id } });
}

/** Feature 60 FR-015 / FR-025: one new conduct policy version of the school. */
export interface ConductPolicyBody {
  intent_id: string;
  organization_id: string;
  jurisdiction: string;
  effective_from: string;
  effective_until?: string;
  proof_standard?: string;
  appeal_window_days?: number;
  aggregate_min_cell_size?: number;
  allowed_outcome_types?: string[];
}

export async function publishConductPolicy(body: ConductPolicyBody): Promise<void> {
  await backendApi.post('/disciplinary/conduct-policy-versions', body);
}
