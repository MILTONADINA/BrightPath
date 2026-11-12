/**
 * Feature 62 (FR-006/007/008, US-62.4): wire types and backend calls for the
 * versioned accreditor vocabularies, regulator authority versions,
 * certification rule versions and curriculum rule versions. Every call goes
 * through the NestJS backend (backendApi); nothing here holds a default
 * regulator, threshold, duration or grade scale.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export interface AuthorityVersionBase {
  id: string;
  organization_id: string;
  version_no: number;
  supersedes_id: string | null;
  source_document_ref: string;
  created_at: string;
}

export interface VocabularyVersion extends AuthorityVersionBase {
  accreditor_id: string;
  accreditor_name: string;
  competencies: Array<{ code: string; title: string; status: 'active' | 'retired' }>;
  result_terms: Array<{ term: string; label: string }>;
}

export interface RegulatorVersion extends AuthorityVersionBase {
  regulator_id: string;
  regulator_name: string;
  jurisdiction_country: string;
  effective_from: string;
}

export interface CompositionComponent {
  evidence: 'theory' | 'practical';
  satisfying_terms?: string[];
  minimum_score?: string;
  maximum_score?: string;
}

export interface CompositionRule {
  operator: 'all_of' | 'any_of';
  components: CompositionComponent[];
  award_term: string;
  not_awarded_term: string;
}

export interface CertificationRuleVersion extends AuthorityVersionBase {
  programme_id: string;
  regulator_authority_version_id: string;
  accreditor_vocabulary_version_id: string;
  composition_rule: CompositionRule;
}

export interface GradeBand {
  label: string;
  minimum: string;
  maximum: string;
  passing: boolean;
}

export interface CurriculumRuleVersion extends AuthorityVersionBase {
  programme_id: string;
  duration: { value: string; unit: string };
  credit: { system: string; total_required: string; unit_label: string };
  grading: { scale_name: string; bands: GradeBand[] };
  practical: { required: boolean; minimum_hours: number | null };
  attachment: { required: boolean; minimum_weeks: number | null };
}

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

/** Page size the screens request; the backend never returns more than 100. */
export const AUTHORITY_RULES_PAGE_SIZE = 50;

interface ListParams {
  organizationId: string;
  cursor?: string | null;
}

const params = ({ organizationId, cursor }: ListParams) => ({
  organization_id: organizationId,
  limit: AUTHORITY_RULES_PAGE_SIZE,
  ...(cursor ? { cursor } : {}),
});

export async function fetchVocabularyVersions(
  input: ListParams,
): Promise<KeysetPage<VocabularyVersion>> {
  const { data } = await backendApi.get<KeysetPage<VocabularyVersion>>(
    '/tvet/accreditor-vocabulary-versions',
    { params: params(input) },
  );
  return data;
}

export async function fetchRegulatorVersions(
  input: ListParams,
): Promise<KeysetPage<RegulatorVersion>> {
  const { data } = await backendApi.get<KeysetPage<RegulatorVersion>>(
    '/tvet/regulator-authority-versions',
    { params: params(input) },
  );
  return data;
}

export async function fetchCertificationRuleVersions(
  programmeId: string,
  input: ListParams,
): Promise<KeysetPage<CertificationRuleVersion>> {
  const { data } = await backendApi.get<KeysetPage<CertificationRuleVersion>>(
    `/tvet/programmes/${encodeURIComponent(programmeId)}/certification-rule-versions`,
    { params: params(input) },
  );
  return data;
}

export async function fetchCurriculumRuleVersions(
  programmeId: string,
  input: ListParams,
): Promise<KeysetPage<CurriculumRuleVersion>> {
  const { data } = await backendApi.get<KeysetPage<CurriculumRuleVersion>>(
    `/university/programmes/${encodeURIComponent(programmeId)}/curriculum-rule-versions`,
    { params: params(input) },
  );
  return data;
}

/** Clients discriminate by the error code, never by HTTP status. */
export function authorityRulesErrorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = data as { code?: unknown; error?: { code?: unknown } };
  if (typeof envelope.code === 'string') return envelope.code;
  if (typeof envelope.error?.code === 'string') return envelope.error.code;
  return null;
}

/** Plain-language messages for the codes these screens can receive. */
export function authorityRulesErrorMessage(error: unknown): string {
  switch (authorityRulesErrorCode(error)) {
    case 'INSTITUTION.RULES_CAPABILITY.REQUIRED':
      return 'You do not have access to these rules at this school.';
    case 'RELEASE_AUTHORITY_UNAVAILABLE':
    case 'RELEASE.OPERATION.DISABLED':
      return 'This feature is not turned on for your school.';
    case 'INSTITUTION.AUTHORITY.REQUIRED':
      return 'Select the exact authority version first.';
    default:
      return 'The rules could not be loaded. Try again.';
  }
}
