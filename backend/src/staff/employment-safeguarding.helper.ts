import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import type { Tx } from './employment-appeal.helper';
import { deciderAuthorityCurrent } from './employment-decision-gates.helper';
import {
  employmentRecordNotFound,
  intentConflict,
} from './employment-decision.rules';
import {
  assertEscalatorIsNotReporter,
  type custodyColumns,
  reporterProjection,
  SAFEGUARDING_RECORD_EFFECT,
  safeguardingAudit,
} from './employment-safeguarding.rules';
import {
  EmploymentSafeguardingEscalationDto,
  EmploymentSafeguardingReportDto,
} from './dto/employment-safeguarding.dto';

/** EmploymentSafeguardingService.submit, run inside its serializable transaction. */
export async function submitReportInTransaction(
  tx: Tx,
  tenantId: string,
  dto: EmploymentSafeguardingReportDto,
  actorUserId: string,
) {
  const reporter = await reporterStaff(tx, tenantId, actorUserId);
  const scope = {
    tenant_id: tenantId,
    organization_id: reporter.organization_id,
  };
  const replay = await tx.employment_safeguarding_reports.findFirst({
    where: {
      ...scope,
      reporter_staff_id: reporter.id,
      intent_id: dto.intent_id,
    },
  });
  if (replay) {
    if (
      replay.summary_short !== dto.summary_short ||
      replay.urgency !== dto.urgency
    ) {
      intentConflict('safeguarding report');
    }
    return {
      report: reporterProjection(replay, false),
      effect: SAFEGUARDING_RECORD_EFFECT,
    };
  }
  const report = await tx.employment_safeguarding_reports.create({
    data: {
      ...scope,
      reporter_staff_id: reporter.id,
      reporter_user_id: actorUserId,
      intent_id: dto.intent_id,
      summary_short: dto.summary_short,
      urgency: dto.urgency,
    },
  });
  await safeguardingAudit(
    tx,
    scope,
    actorUserId,
    'employment_safeguarding.reported',
    reporter.id,
    {
      urgency: dto.urgency,
    },
  );
  return {
    report: reporterProjection(report, false),
    effect: SAFEGUARDING_RECORD_EFFECT,
  };
}

/** EmploymentSafeguardingService.escalate, run inside its serializable transaction. */
export async function escalateInTransaction(
  tx: Tx,
  reportId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: EmploymentSafeguardingEscalationDto,
  actorUserId: string,
  custody: ReturnType<typeof custodyColumns>,
) {
  const report = await tx.employment_safeguarding_reports.findFirst({
    where: {
      id: reportId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: {
      id: true,
      organization_id: true,
      reporter_user_id: true,
      reporter_staff_id: true,
    },
  });
  if (!report) employmentRecordNotFound('Safeguarding report');
  const where = {
    tenant_id: tenantId,
    organization_id: report.organization_id,
  };
  const replay = await tx.employment_safeguarding_escalations.findFirst({
    where: { ...where, intent_id: dto.intent_id },
  });
  if (replay) {
    if (replay.report_id !== report.id)
      intentConflict('safeguarding escalation');
    return { escalation: replay, effect: SAFEGUARDING_RECORD_EFFECT };
  }
  assertEscalatorIsNotReporter(actorUserId, report.reporter_user_id);
  const current = await deciderAuthorityCurrent(
    tx,
    tenantId,
    report.organization_id,
    actorUserId,
    'employment.safeguarding.escalate',
  );
  if (!current) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'The escalation authority is no longer current for this school',
    );
  }
  const escalation = await tx.employment_safeguarding_escalations.create({
    data: {
      ...where,
      report_id: report.id,
      intent_id: dto.intent_id,
      route_ref: dto.route_ref,
      reason_ref: dto.reason_ref,
      escalated_by: actorUserId,
      ...custody,
    },
  });
  await safeguardingAudit(
    tx,
    where,
    actorUserId,
    'employment_safeguarding.escalated',
    report.reporter_staff_id,
    {
      custody_recorded: String(custody.evidence_custody_ref !== null),
    },
  );
  return { escalation, effect: SAFEGUARDING_RECORD_EFFECT };
}

export async function reporterStaff(
  db: Pick<Tx, 'staff'>,
  tenantId: string,
  actorUserId: string,
) {
  const reporter = await db.staff.findFirst({
    where: { tenant_id: tenantId, user_id: actorUserId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!reporter) employmentRecordNotFound('Staff member');
  return reporter;
}
