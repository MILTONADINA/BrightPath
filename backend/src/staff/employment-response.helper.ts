import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { loadDecisionPolicy } from './employment-decision-gates.helper';
import {
  assertWaiverStepDefined,
  employmentRecordNotFound,
  intentConflict,
} from './employment-decision.rules';
import {
  EmploymentResponseSubmitDto,
  EmploymentResponseWaiverDto,
} from './dto/employment-decision.dto';

type Matter = {
  finding_id: string | null;
  redundancy_proposal_id: string | null;
};
type StaffScope = {
  tenant_id: string;
  organization_id: string;
  staff_id: string;
};

function matterOf(dto: {
  finding_id?: string;
  redundancy_proposal_id?: string;
}): Matter {
  return {
    finding_id: dto.finding_id ?? null,
    redundancy_proposal_id: dto.redundancy_proposal_id ?? null,
  };
}

/** The matter must belong to the same tenant, school and staff member. */
async function assertMatterExists(tx: Tx, scope: StaffScope, matter: Matter) {
  const found = matter.finding_id
    ? await tx.employment_findings.findFirst({
        where: { ...scope, id: matter.finding_id },
        select: { id: true },
      })
    : await tx.employment_redundancy_proposals.findFirst({
        where: { ...scope, id: matter.redundancy_proposal_id ?? '' },
        select: { id: true },
      });
  if (!found) employmentRecordNotFound('Employment matter');
}

function audit(
  tx: Tx,
  scope: StaffScope,
  actorUserId: string,
  action: string,
  changes: Record<string, string>,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: scope.tenant_id,
      user_id: actorUserId,
      action,
      resource_type: 'staff',
      resource_id: scope.staff_id,
      school_id: scope.organization_id,
      changes,
      status: 'success',
    },
  });
}

/**
 * The subject employee records their own response or accommodation request
 * (FR-006, FR-011). Only the subject may submit: a recorded-representative path is
 * not modelled yet, so anyone else is answered as not found (404, deny by default).
 */
export async function submitResponseInTransaction(
  tx: Tx,
  staffId: string,
  tenantId: string,
  dto: EmploymentResponseSubmitDto,
  actorUserId: string,
) {
  const subject = await tx.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      user_id: actorUserId,
      deleted_at: null,
    },
    select: { id: true, organization_id: true },
  });
  if (!subject) employmentRecordNotFound('Employment case');
  const scope: StaffScope = {
    tenant_id: tenantId,
    organization_id: subject.organization_id,
    staff_id: subject.id,
  };
  const matter = matterOf(dto);

  const replay = await tx.employment_responses.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organization_id,
      intent_id: dto.intent_id,
    },
  });
  if (replay) {
    const same =
      replay.staff_id === subject.id &&
      replay.finding_id === matter.finding_id &&
      replay.redundancy_proposal_id === matter.redundancy_proposal_id &&
      replay.response_kind === dto.response_kind &&
      replay.response_ref === dto.response_ref;
    return same ? replay : intentConflict('employee response');
  }

  await assertMatterExists(tx, scope, matter);
  const response = await tx.employment_responses.create({
    data: {
      ...scope,
      ...matter,
      intent_id: dto.intent_id,
      response_kind: dto.response_kind,
      response_ref: dto.response_ref,
      submitted_by: actorUserId,
    },
  });
  await audit(tx, scope, actorUserId, 'employment_response.received', {
    response_kind: dto.response_kind,
  });
  return response;
}

/**
 * A human records a response waiver only where the published decision policy
 * defines a waiver step (FR-006). Silence is never a waiver; the subject cannot
 * waive their own response.
 */
export async function recordWaiverInTransaction(
  tx: Tx,
  staffId: string,
  tenantId: string,
  orgScope: ActorOrganizationScope,
  dto: EmploymentResponseWaiverDto,
  actorUserId: string,
) {
  const staff = await loadScopedStaff(tx, tenantId, orgScope, staffId);
  if (!staff) employmentRecordNotFound('Staff member');
  const scope: StaffScope = {
    tenant_id: tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const matter = matterOf(dto);

  const replay = await tx.employment_response_waivers.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organization_id,
      intent_id: dto.intent_id,
    },
  });
  if (replay) {
    const same =
      replay.staff_id === staff.id &&
      replay.finding_id === matter.finding_id &&
      replay.redundancy_proposal_id === matter.redundancy_proposal_id;
    return same ? replay : intentConflict('response waiver');
  }

  await assertMatterExists(tx, scope, matter);
  const actorStaff = await tx.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organization_id,
      user_id: actorUserId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (actorStaff?.id === staff.id) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_ACTOR_CONFLICTED,
      'The employee cannot waive their own response step',
    );
  }
  const policy = await loadDecisionPolicy(
    tx,
    { tenantId, organizationId: scope.organization_id, staffId: staff.id },
    dto.jurisdiction,
  );
  assertWaiverStepDefined(policy?.rules ?? null);

  const waiver = await tx.employment_response_waivers.create({
    data: {
      ...scope,
      ...matter,
      intent_id: dto.intent_id,
      policy_version_id: policy!.id,
      reason_ref: dto.reason_ref,
      waived_by: actorUserId,
    },
  });
  await audit(tx, scope, actorUserId, 'employment_response.waived', {
    policy_version_id: policy!.id,
  });
  return waiver;
}
