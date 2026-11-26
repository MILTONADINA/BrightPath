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

export async function publishPolicy(
  organizationId: string,
  body: PolicyElements & {
    base_version_no: number | null;
    effective_from: string;
    effective_to?: string | null;
  },
  intent: { intent_id: string; key: string },
): Promise<PolicyVersion> {
  const { data } = await backendApi.put(
    `/organization/institutions/${organizationId}/policy`,
    { ...body, intent_id: intent.intent_id },
    keyed(intent.key),
  );
  return data;
}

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
