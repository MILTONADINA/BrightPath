import { ForbiddenException } from '@nestjs/common';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { rolesForEmploymentCapability } from '../common/capabilities/employment.capabilities';
import type { Tx } from './employment-appeal.helper';
import {
  currentCaseState,
  EMPLOYMENT_CASE_EVENT_KINDS,
} from './employment-complaint-case.rules';
import {
  DECISION_POLICY_KIND,
  type DecisionGateFacts,
  type DecisionPolicyRules,
  isDeciderConflicted,
  parseDecisionPolicyRules,
} from './employment-decision.rules';
import { EmploymentDecisionCommitDto } from './dto/employment-decision.dto';
import { requireComplaintCaseRole } from './employment-case-effect.helper';

/** The subject staff row and school every read below is predicated on. */
export interface DecisionScope {
  tenantId: string;
  organizationId: string;
  staffId: string;
}

export interface DecisionGateContext {
  facts: DecisionGateFacts;
  policyVersionId: string | null;
  complaintId: string | null;
  responseId: string | null;
  waiverId: string | null;
}

/** Latest published decision-process policy for the subject's school (FR-022). */
export async function loadDecisionPolicy(
  tx: Tx,
  scope: DecisionScope,
  jurisdiction: string,
): Promise<{ id: string; rules: DecisionPolicyRules | null } | null> {
  const policy = await tx.employment_policy_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      jurisdiction,
      policy_kind: DECISION_POLICY_KIND,
      effective_from: { lte: new Date() },
    },
    orderBy: [{ version_no: 'desc' }],
    select: { id: true, rules: true },
  });
  return policy
    ? { id: policy.id, rules: parseDecisionPolicyRules(policy.rules) }
    : null;
}

/**
 * Stale-authority check (FR-006, FR-020): the decider's role rows are re-read inside
 * the transaction; the guard's request-time scope is not trusted at effect time.
 */
export async function deciderAuthorityCurrent(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  actorUserId: string,
  capability: string,
): Promise<boolean> {
  try {
    const scope = await resolveActorCapabilityOrganizationScope(
      tx,
      tenantId,
      actorUserId,
      rolesForEmploymentCapability(capability),
    );
    return scopeCoversOrganization(scope, organizationId);
  } catch (error) {
    if (error instanceof ForbiddenException) return false;
    throw error;
  }
}

/** Reads every gate fact for one decision; all reads carry tenant + school. */
export async function loadDecisionGateContext(
  tx: Tx,
  scope: DecisionScope,
  dto: EmploymentDecisionCommitDto,
  actorUserId: string,
): Promise<DecisionGateContext> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    staff_id: scope.staffId,
  };
  const policy = await loadDecisionPolicy(tx, scope, dto.jurisdiction);
  const authorityCurrent = await deciderAuthorityCurrent(
    tx,
    scope.tenantId,
    scope.organizationId,
    actorUserId,
    'employment.decision.commit',
  );
  const actorStaff = await tx.staff.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      user_id: actorUserId,
      deleted_at: null,
    },
    select: { id: true },
  });

  const finding = dto.finding_id
    ? await tx.employment_findings.findFirst({
        where: { ...where, id: dto.finding_id },
        select: {
          id: true,
          outcome: true,
          finding_officer_id: true,
          complaint_id: true,
        },
      })
    : null;
  const correction = finding
    ? await tx.employment_findings.findFirst({
        where: { ...where, supersedes_finding_id: finding.id },
        select: { id: true },
      })
    : null;
  const proposal = dto.redundancy_proposal_id
    ? await tx.employment_redundancy_proposals.findFirst({
        where: { ...where, id: dto.redundancy_proposal_id },
        select: { id: true, proposed_by: true },
      })
    : null;

  const complaintId = finding?.complaint_id ?? null;
  const caseScope = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    complaint_id: complaintId ?? '',
  };
  const complaint = complaintId
    ? await tx.employment_complaints.findFirst({
        where: {
          id: complaintId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
        select: { complainant_staff_id: true },
      })
    : null;
  const investigation = complaintId
    ? await tx.employment_investigations.findFirst({
        where: caseScope,
        select: { investigator_staff_id: true },
      })
    : null;
  const events = complaintId
    ? await tx.employment_complaint_events.findMany({
        where: caseScope,
        select: { event_kind: true },
        take: EMPLOYMENT_CASE_EVENT_KINDS.length, // unique per (tenant, complaint, kind)
      })
    : [];

  const matter = finding
    ? { finding_id: finding.id }
    : { redundancy_proposal_id: proposal?.id ?? '' };
  const response = await tx.employment_responses.findFirst({
    where: { ...where, ...matter },
    orderBy: [{ created_at: 'desc' }],
    select: { id: true },
  });
  const waiver = response
    ? null
    : await tx.employment_response_waivers.findFirst({
        where: { ...where, ...matter },
        orderBy: [{ created_at: 'desc' }],
        select: { id: true },
      });

  if (complaintId) {
    await requireComplaintCaseRole(
      tx,
      scope.tenantId,
      scope.organizationId,
      complaintId,
      actorUserId,
      'decision_maker',
    );
  }

  return {
    policyVersionId: policy?.id ?? null,
    complaintId,
    responseId: response?.id ?? null,
    waiverId: waiver?.id ?? null,
    facts: {
      kind: dto.decision_kind,
      policyRules: policy?.rules ?? null,
      authorityCurrent,
      deciderConflicted: isDeciderConflicted({
        actorUserId,
        actorStaffId: actorStaff?.id ?? null,
        subjectStaffId: scope.staffId,
        complainantStaffId: complaint?.complainant_staff_id ?? null,
        investigatorStaffId: investigation?.investigator_staff_id ?? null,
        findingOfficerUserId: finding?.finding_officer_id ?? null,
        proposerUserId: proposal?.proposed_by ?? null,
      }),
      finding: finding
        ? { upheld: finding.outcome === 'upheld', current: correction === null }
        : null,
      proposalRecorded: proposal !== null,
      responseOrWaiverRecorded: Boolean(response ?? waiver),
      providedReviewKinds: (dto.reviews ?? []).map((r) => r.review_kind),
      caseInvestigationOpened: complaintId
        ? currentCaseState(events) === 'investigation_opened'
        : null,
    },
  };
}
