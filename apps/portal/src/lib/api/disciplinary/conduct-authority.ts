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
  record_label: string | null;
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
  const { data } = await backendApi.get<T>(
    `${BASE}/schools/${encodeURIComponent(schoolId)}/${list}`,
    {
      params: { limit: PAGE, ...(after ? { after } : {}) },
    }
  );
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

export interface ConductPolicyDraftRow {
  id: string;
  version: number;
  jurisdiction: string;
  effective_from: string;
  effective_until: string | null;
  appeal_window_days: number | null;
  proof_standard: string | null;
  aggregate_min_cell_size: number | null;
  allowed_outcome_types: string[];
  drafted_at: string;
  may_publish: boolean;
  published: boolean;
}

const POLICY_DRAFTS = '/disciplinary/conduct-policy-drafts';
const withKey = (intent: string) => ({ headers: { 'Idempotency-Key': intent } });

/** Feature 60 FR-025: one holder drafts, another publishes what they read. */
export async function draftConductPolicy(body: ConductPolicyBody): Promise<void> {
  await backendApi.post(POLICY_DRAFTS, body, withKey(body.intent_id));
}

export const fetchPolicyDrafts = async (schoolId: string, after: string | null) =>
  (
    await backendApi.get<Page<ConductPolicyDraftRow>>(POLICY_DRAFTS, {
      params: { organization_id: schoolId, limit: PAGE, ...(after ? { after } : {}) },
    })
  ).data;

export async function publishConductPolicy(body: {
  intent_id: string;
  organization_id: string;
  draft_id: string;
  expected_version: number;
}): Promise<void> {
  await backendApi.post('/disciplinary/conduct-policy-versions', body, withKey(body.intent_id));
}

/** Feature 60 FR-028 / FR-029: one person drafts, another approves. */
export type DraftKind = 'PURPOSE' | 'MEASURE';

export interface AssignmentRow {
  id: string;
  version: number;
  person_name: string | null;
  partition: ConductPartition | null;
  record_label: string | null;
  learner_name: string | null;
  expires_at: string | null;
  may_decide: boolean;
}

export interface SafetyMeasureRow {
  id: string;
  learner_name: string | null;
  action: string;
  review_by: string;
}

export interface DraftBody {
  intent_id: string;
  kind: DraftKind;
  principal_id: string;
  reason_code: string;
  partition?: ConductPartition;
  expires_at?: string;
  measure_id?: string;
  incident_id?: string;
}

const school = (schoolId: string) => `${BASE}/schools/${encodeURIComponent(schoolId)}`;

export const fetchDrafts = async (schoolId: string, kind: DraftKind, after: string | null) =>
  (
    await backendApi.get<Page<AssignmentRow>>(`${school(schoolId)}/assignment-drafts`, {
      params: { kind, limit: PAGE, ...(after ? { after } : {}) },
    })
  ).data;
export const fetchSafetyMeasures = (schoolId: string, after: string | null) =>
  read<Page<SafetyMeasureRow>>(schoolId, 'safety-measures', after);
export const fetchGrantRecords = (schoolId: string, after: string | null) =>
  read<Page<{ id: string; label: string }>>(schoolId, 'grant-records', after);
export const fetchResponsibilities = (schoolId: string, after: string | null) =>
  read<Page<AssignmentRow>>(schoolId, 'measure-responsibilities', after);
export const fetchMySafetyMeasures = async (after: string | null) =>
  (
    await backendApi.get<Page<AssignmentRow>>(`${BASE}/my-safety-measures`, {
      params: { limit: PAGE, ...(after ? { after } : {}) },
    })
  ).data;

const write = async (url: string, body: { intent_id: string }) => {
  await backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
};
export const createDraft = (schoolId: string, body: DraftBody) =>
  write(`${school(schoolId)}/assignment-drafts`, body);
export const approveDraft = (
  schoolId: string,
  id: string,
  body: { intent_id: string; expected_version: number }
) => write(`${school(schoolId)}/assignment-drafts/${encodeURIComponent(id)}/approvals`, body);
export const endResponsibility = (
  schoolId: string,
  id: string,
  body: { intent_id: string; expected_version: number }
) => write(`${school(schoolId)}/measure-responsibilities/${encodeURIComponent(id)}/endings`, body);
