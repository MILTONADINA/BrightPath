import type {
  research_governance_decisions,
  research_policy_events,
} from '@prisma/client';
import { POLICY_FAMILIES } from './examination-policies/policy-values.helper';
import { storedPolicyValues } from './examination-policies/policy-columns.helper';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import type {
  ResearchDecisionView,
  ResearchDecisionWriteDto,
} from './dto/university-research-decision-ledger.dto';
import type {
  ResearchPolicyParamsDto,
  ResearchPolicyWriteDto,
  UniversityLifecycleView,
} from './dto/university-research-lifecycle.dto';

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
  const family = POLICY_FAMILIES.find((value) => value === row.family);
  if (!family) throw new Error('Unexpected research policy family');
  return {
    id: row.id,
    family: row.family,
    version: row.revision,
    state: row.transition,
    values: storedPolicyValues(family, row),
  };
}

/** Field by field: tenant and actor come from the request context only. */
export function researchDecisionCommand(
  dto: ResearchDecisionWriteDto,
  action: ResearchGovernanceCommand['action'],
): ResearchGovernanceCommand {
  return {
    action,
    organizationId: dto.organization_id,
    subjectUserId: dto.subject_user_id,
    intentId: dto.intent_id,
    reason: dto.reason,
    evidence: dto.evidence,
    provenance: dto.provenance,
    validFrom: dto.valid_from,
    validTo: dto.valid_to,
    projectId: dto.project_id,
    capability: dto.capability,
    supersedesId: dto.supersedes_id,
    resourceId: dto.resource_id,
  };
}

/** Explicit allow-list: actor, request content and tenant never leave. */
export function researchDecisionView(
  row: research_governance_decisions,
): ResearchDecisionView {
  return {
    id: row.id,
    action: row.action,
    organization_id: row.organization_id,
    subject_user_id: row.subject_user_id,
    project_id: row.project_id,
    capability: row.capability,
    resource_id: row.resource_id,
    supersedes_id: row.supersedes_id,
    valid_from: row.valid_from,
    valid_to: row.valid_to,
  };
}
