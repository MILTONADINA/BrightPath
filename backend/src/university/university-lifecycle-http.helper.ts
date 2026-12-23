import type {
  research_policy_events,
  tertiary_policy_facts,
} from '@prisma/client';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { researchAuthorityContext } from './research-impersonation.helper';
import {
  policyValues,
  POLICY_FAMILIES as RESEARCH_FAMILIES,
} from './examination-policies/policy-values.helper';
import {
  policyValues as registrationValues,
  POLICY_FAMILIES as REGISTRATION_FAMILIES,
} from './registration-policies/policy-contract';
import type {
  UniversityLifecycleView,
  ResearchPolicyParamsDto,
  ResearchPolicyWriteDto,
  RegistrationPolicyParamsDto,
  RegistrationPolicyQueryDto,
} from './dto/university-lifecycle.dto';

export function registrationCommand<T extends { base_id?: string | null }>(
  params: RegistrationPolicyParamsDto,
  dto: T,
) {
  return { ...dto, family: params.family, base_id: dto.base_id ?? null };
}
/** Named fields only: the tenant is added from the request context later. */
export function registrationScope(
  params: RegistrationPolicyParamsDto,
  dto: RegistrationPolicyQueryDto,
) {
  return {
    organization_id: dto.organization_id,
    programme_key: dto.programme_key,
    family: params.family,
  };
}

export function lifecycleActor(request: RoleScopedRequest) {
  return {
    ...researchAuthorityContext(request),
    mfaVerified: false,
    impersonated: false,
  };
}
export function researchPolicyCommand(
  params: ResearchPolicyParamsDto,
  dto: ResearchPolicyWriteDto,
  transition: 'draft' | 'publish' | 'withdraw',
) {
  return {
    organizationId: dto.organization_id,
    programmeId: dto.programme_id,
    family: params.family,
    transition,
    intentId: dto.intent_id,
    expectedHeadId: dto.expected_head_id ?? null,
    draftId: dto.draft_id ?? null,
    values: dto.values,
    reason: dto.reason,
    evidence: dto.evidence,
    validFrom: dto.valid_from,
    validTo: dto.valid_to ?? null,
  };
}
export function researchPolicyView(
  row: research_policy_events,
): UniversityLifecycleView {
  const family = RESEARCH_FAMILIES.find((value) => value === row.family);
  if (!family) throw new Error('Unexpected research policy family');
  return {
    id: row.id,
    family: row.family,
    version: row.revision,
    state: row.transition,
    values: policyValues(family, row.payload),
  };
}
export function registrationPolicyView(
  row: tertiary_policy_facts,
): UniversityLifecycleView {
  const family = REGISTRATION_FAMILIES.find((value) => value === row.family);
  if (!family) throw new Error('Unexpected registration policy family');
  return {
    id: row.id,
    family: row.family,
    version: row.revision,
    state: row.kind,
    values: registrationValues(family, row.values),
  };
}
