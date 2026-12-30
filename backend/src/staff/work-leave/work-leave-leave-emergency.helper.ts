import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertRecordInScope,
  dateOnlyString,
  findStaffInScope,
  notFound,
  refuse,
  requireGrant,
  toDateOnly,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type {
  WorkLeaveEmergencyRecordDto,
  WorkLeaveReconcileEmergencyDto,
} from './dto/work-leave-leave.dto';

/**
 * FR-012 / US-43.7: the manual emergency leave procedure survives a denial or
 * outage. The record carries minimum identity (staff id + dates, no reason, no
 * evidence) and is reconciled EXACTLY ONCE to a versioned leave request (unique
 * reconciled_request_id + conditional update on a NULL link).
 */

export async function recordEmergencyLeave(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveEmergencyRecordDto,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_EMERGENCY_RECORD);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const prior = await deps.prisma.manual_emergency_leave_records.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) return prior;
  if (body.end_date < body.start_date)
    return refuse(
      deps,
      actor,
      'leave.emergency',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.manual_emergency_leave_records.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        start_date: toDateOnly(body.start_date),
        end_date: toDateOnly(body.end_date),
        recorded_by: actor.actorUserId,
        intent_id: body.intent_id,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'leave.emergency.recorded',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}

export async function reconcileEmergencyLeave(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  recordId: string,
  body: WorkLeaveReconcileEmergencyDto,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_EMERGENCY_RECORD);
  const record = await deps.prisma.manual_emergency_leave_records.findFirst({
    where: { id: recordId, tenant_id: actor.tenantId },
  });
  if (!record) throw notFound();
  assertRecordInScope(scope, record.organization_id);
  if (record.reconciled_request_id) {
    if (record.reconciled_request_id === body.leave_request_id) return record;
    return refuse(
      deps,
      actor,
      'leave.emergency.reconcile',
      ErrorCode.WORK_LEAVE_STATE_INVALID,
    );
  }
  const request = await deps.prisma.leave_requests.findFirst({
    where: {
      id: body.leave_request_id,
      tenant_id: actor.tenantId,
      organization_id: record.organization_id,
      staff_id: record.staff_id,
    },
    select: { id: true, start_date: true, end_date: true },
  });
  if (!request) throw notFound();
  const overlaps =
    dateOnlyString(request.start_date) <= dateOnlyString(record.end_date) &&
    dateOnlyString(record.start_date) <= dateOnlyString(request.end_date);
  if (!overlaps) {
    // Signal `leave balance/conflict/cutoff mismatch`.
    return refuse(
      deps,
      actor,
      'leave.emergency.reconcile',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    const updated = await tx.manual_emergency_leave_records.updateMany({
      where: {
        id: record.id,
        tenant_id: actor.tenantId,
        organization_id: record.organization_id,
        reconciled_request_id: null,
      },
      data: { reconciled_request_id: request.id },
    });
    if (updated.count !== 1)
      return refuse(
        deps,
        actor,
        'leave.emergency.reconcile',
        ErrorCode.WORK_LEAVE_STATE_INVALID,
      );
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'UPDATE',
        resourceType: 'leave.emergency.reconciled',
        resourceId: record.id,
        schoolId: record.organization_id,
      },
      { tx },
    );
    return { ...record, reconciled_request_id: request.id };
  });
}
