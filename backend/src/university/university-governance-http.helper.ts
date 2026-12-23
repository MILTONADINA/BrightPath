import type {
  research_governance_decisions,
  university_qualification_facts,
  university_qualification_policies,
} from '@prisma/client';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import type {
  QualificationFactView,
  QualificationPolicyView,
  ResearchDecisionView,
  ResearchDecisionWriteDto,
} from './dto/university-governance.dto';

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

/** Explicit allow-lists: actor, request content and tenant never leave. */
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
export function qualificationPolicyView(
  row: Pick<
    university_qualification_policies,
    | 'id'
    | 'family'
    | 'programme_id'
    | 'version'
    | 'codes'
    | 'effective_from'
    | 'effective_to'
  >,
): QualificationPolicyView {
  return {
    id: row.id,
    family: row.family,
    programme_id: row.programme_id,
    version: row.version,
    codes: row.codes,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
  };
}
export function qualificationFactView(
  row: university_qualification_facts,
): QualificationFactView {
  return {
    id: row.id,
    family: row.family,
    programme_id: row.programme_id,
    subject_id: row.subject_id,
    criterion: row.criterion,
    purpose: row.purpose,
    state: row.state,
    version: row.version,
    policy_id: row.policy_id,
    supersedes_id: row.supersedes_id,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
  };
}
