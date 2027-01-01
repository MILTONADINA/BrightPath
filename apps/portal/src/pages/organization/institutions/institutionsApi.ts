import { backendApi } from '@/lib/api/backendApi';
import type { InstitutionLevel } from '@/lib/constants/institution-levels';

/** Feature 62 setup API client. Calls the NestJS backend only. */

export const INSTITUTION_TYPES = [
  'PRE_PRIMARY',
  'PRIMARY',
  'SECONDARY',
  'COLLEGE',
  'POLYTECHNIC',
  'TVET',
  'UNIVERSITY',
] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  PRE_PRIMARY: 'Pre-primary',
  PRIMARY: 'Primary',
  SECONDARY: 'Secondary',
  COLLEGE: 'College',
  POLYTECHNIC: 'Polytechnic',
  TVET: 'TVET institute',
  UNIVERSITY: 'University',
};

export interface TaxonomyVersion {
  id: string;
  organization_id: string;
  version_no: number;
  institution_type: InstitutionType;
  local_label: string | null;
  created_at: string;
}

export interface CreatedInstitution {
  organization_id: string;
  organization_type: string;
  school_id: string;
  taxonomy: TaxonomyVersion;
  enabled_operations: string[];
}

export interface PolicyElements {
  age: { age_of_majority_years?: number };
  guardian: {
    minor_requires_guardian?: boolean;
    adult_guardian_access?: 'explicit_grant_only' | 'none';
  };
  calendar: { calendar_ref?: string; timezone?: string };
  grading: { grading_scheme_ref?: string };
  attendance: {
    attendance_mode?: 'daily' | 'per_session';
    notify_guardian_of_minor_absence?: boolean;
  };
}

export interface PolicyVersion {
  id: string;
  version_no: number;
  effective_from: string;
  effective_to: string | null;
  age_policy: PolicyElements['age'];
  guardian_policy: PolicyElements['guardian'];
  calendar_policy: PolicyElements['calendar'];
  grading_policy: PolicyElements['grading'];
  attendance_policy: PolicyElements['attendance'];
  created_at: string;
}

export interface Page<T> {
  items: T[];
  next_before_version_no: number | null;
}

const newId = () => crypto.randomUUID();
const keyed = (key: string) => ({ headers: { 'Idempotency-Key': key } });

/** One intent per user action; a retry must reuse the same intent and key. */
export function newIntent() {
  const id = newId();
  return { intent_id: id, key: id };
}

export async function createInstitution(
  body: {
    name: string;
    institution_type: InstitutionType;
    institution_level: InstitutionLevel;
    local_label?: string;
    parent_organization_id?: string;
  },
  intent: { intent_id: string; key: string },
): Promise<CreatedInstitution> {
  const { data } = await backendApi.post(
    '/organization/institutions',
    { ...body, intent_id: intent.intent_id },
    keyed(intent.key),
  );
  return data;
}

export async function listTaxonomyVersions(
  organizationId: string,
): Promise<Page<TaxonomyVersion>> {
  const { data } = await backendApi.get(
    `/organization/institutions/${organizationId}/taxonomy-versions`,
    { params: { limit: 25 } },
  );
  return data;
}

/** A draft one holder saved; another publishes it (IS-AC1..7). */
export interface DraftHead {
  id: string;
  draft_no: number;
  base_version_no: number;
  drafted_by: string;
  created_at: string;
}

export interface PolicyDraft extends DraftHead {
  effective_from: string;
  effective_to: string | null;
  age_of_majority_years: number;
  minor_requires_guardian: boolean;
  adult_guardian_access: string;
  calendar_ref: string;
  timezone: string;
  grading_scheme_ref: string;
  attendance_mode: string;
  notify_guardian_of_minor_absence: boolean;
}

export interface TaxonomyDraft extends DraftHead {
  institution_type: InstitutionType;
  local_label: string | null;
}

export interface LatestDraft<T> {
  draft: T | null;
  current_version_no: number;
}

export type PolicyDraftBody = PolicyElements & {
  base_version_no: number;
  effective_from: string;
};

export interface TaxonomyDraftBody {
  base_version_no: number;
  institution_type: InstitutionType;
  local_label?: string;
}

type Intent = { intent_id: string; key: string };

const at = (organizationId: string, rest: string) =>
  `/organization/institutions/${organizationId}/${rest}`;

async function write<T>(url: string, body: object, intent: Intent): Promise<T> {
  const { data } = await backendApi.post(
    url,
    { ...body, intent_id: intent.intent_id },
    keyed(intent.key),
  );
  return data;
}

export async function latestPolicyDraft(
  organizationId: string,
): Promise<LatestDraft<PolicyDraft>> {
  const { data } = await backendApi.get(at(organizationId, 'policy/draft'));
  return data;
}

export const savePolicyDraft = (
  organizationId: string,
  body: PolicyDraftBody,
  intent: Intent,
) => write<PolicyDraft>(at(organizationId, 'policy/drafts'), body, intent);

export async function latestTaxonomyDraft(
  organizationId: string,
): Promise<LatestDraft<TaxonomyDraft>> {
  const { data } = await backendApi.get(at(organizationId, 'taxonomy-draft'));
  return data;
}

export const saveTaxonomyDraft = (
  organizationId: string,
  body: TaxonomyDraftBody,
  intent: Intent,
) => write<TaxonomyDraft>(at(organizationId, 'taxonomy-drafts'), body, intent);

/** Publishes exactly the draft the person read. */
export const publishDraft = (
  organizationId: string,
  kind: 'policy/publications' | 'taxonomy-publications',
  draft: Pick<DraftHead, 'id' | 'draft_no'>,
  intent: Intent,
) =>
  write<{ version_no: number }>(
    at(organizationId, kind),
    { draft_id: draft.id, draft_no: draft.draft_no },
    intent,
  );

export async function listPolicyHistory(
  organizationId: string,
  beforeVersionNo?: number,
): Promise<Page<PolicyVersion>> {
  const { data } = await backendApi.get(
    `/organization/institutions/${organizationId}/policy/history`,
    { params: { limit: 25, before_version_no: beforeVersionNo } },
  );
  return data;
}
