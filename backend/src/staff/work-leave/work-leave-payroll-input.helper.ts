import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { payrollAdmission } from '../../common/graph-work-and-leave-policy-helper';
import {
  assertSameDigest,
  findStaffInScope,
  notFound,
  refuse,
  requestDigest,
  requireGrant,
  type ScopedStaff,
  type WorkLeaveActor,
} from './work-leave-access.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import type { WorkLeavePayrollTimeInputDto } from './dto/work-leave-timesheet.dto';

/**
 * FR-015 / US-43.9: payroll time input admits only a versioned APPROVED
 * timesheet version or leave decision into a FROZEN cohort. Raw observations
 * have no admission path at all (source_kind is TIMESHEET or LEAVE only); a
 * non-current source version is a conflict; a second input for the same
 * cohort/staff/kind is accepted only as an attributable adjustment of the
 * existing one. Cohorts belong to BPA-PAYROLL: without a configured cohort
 * provider every admission refuses as not frozen.
 */

interface SourceFacts {
  state: string | null;
  isCurrent: boolean;
}

async function timesheetSource(
  deps: WorkLeaveFullDeps,
  tenantId: string,
  staff: ScopedStaff,
  versionId: string,
): Promise<SourceFacts> {
  const version = await deps.prisma.timesheet_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: staff.organization_id,
    },
    select: { timesheet_id: true, version: true, state: true },
  });
  if (!version) throw notFound();
  const sheet = await deps.prisma.timesheets.findFirst({
    where: {
      id: version.timesheet_id,
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
    select: { current_version: true },
  });
  if (!sheet) throw notFound();
  return {
    state: version.state,
    isCurrent: sheet.current_version === version.version,
  };
}

async function leaveSource(
  deps: WorkLeaveFullDeps,
  tenantId: string,
  staff: ScopedStaff,
  decisionId: string,
): Promise<SourceFacts> {
  const decision = await deps.prisma.leave_decisions.findFirst({
    where: {
      id: decisionId,
      tenant_id: tenantId,
      organization_id: staff.organization_id,
    },
    select: { leave_request_id: true, request_version: true, outcome: true },
  });
  if (!decision) throw notFound();
  const request = await deps.prisma.leave_requests.findFirst({
    where: {
      id: decision.leave_request_id,
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
    select: { version: true },
  });
  if (!request) throw notFound();
  // A decision moves the request from version v to v+1; any later change
  // (cancellation, appeal decision) makes this decision non-current.
  return {
    state: decision.outcome,
    isCurrent: request.version === decision.request_version + 1,
  };
}

export async function admitPayrollTimeInput(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  body: WorkLeavePayrollTimeInputDto,
) {
  const scope = await requireGrant(deps, actor, CAP.PAYROLL_INPUT_ADMIT);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const digest = requestDigest(body);
  const prior = await deps.prisma.payroll_time_inputs.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return prior;
  }
  const cohort = await deps.ports.payroll.cohort(
    actor.tenantId,
    body.cohort_id,
  );
  if (cohort && cohort.organization_id !== staff.organization_id)
    throw notFound();
  const source =
    body.source_kind === 'TIMESHEET'
      ? await timesheetSource(
          deps,
          actor.tenantId,
          staff,
          body.source_timesheet_version_id as string,
        )
      : await leaveSource(
          deps,
          actor.tenantId,
          staff,
          body.source_leave_decision_id as string,
        );
  const base = {
    tenant_id: actor.tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const existing = await deps.prisma.payroll_time_inputs.findFirst({
    where: {
      ...base,
      cohort_id: body.cohort_id,
      source_kind: body.source_kind,
    },
    orderBy: { created_at: 'desc' },
    select: { id: true },
  });
  if (body.adjusts_id) {
    const target = await deps.prisma.payroll_time_inputs.findFirst({
      where: { ...base, id: body.adjusts_id },
      select: { id: true },
    });
    if (!target) throw notFound();
  }
  const verdict = payrollAdmission({
    cohortFrozen: cohort ? cohort.frozen : null,
    sourceState: source.state,
    sourceIsCurrentVersion: source.isCurrent,
    existingInputId: existing?.id ?? null,
    adjustsId: body.adjusts_id ?? null,
  });
  if (!verdict.ok) return refuse(deps, actor, 'payroll.input', verdict.code);
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.payroll_time_inputs.create({
      data: {
        ...base,
        cohort_id: body.cohort_id,
        source_kind: body.source_kind,
        source_timesheet_version_id:
          body.source_kind === 'TIMESHEET'
            ? (body.source_timesheet_version_id ?? null)
            : null,
        source_leave_decision_id:
          body.source_kind === 'LEAVE'
            ? (body.source_leave_decision_id ?? null)
            : null,
        adjusts_id: body.adjusts_id ?? null,
        admitted_by: actor.actorUserId,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: body.adjusts_id
          ? 'payroll.input.adjusted'
          : 'payroll.input.admitted',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}
