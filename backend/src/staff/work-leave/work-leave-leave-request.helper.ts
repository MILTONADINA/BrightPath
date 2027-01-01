import { Prisma } from '@prisma/client';
import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { projectLeaveRequest } from '../../common/graph-work-and-leave-policy-helper';
import { requiredOrganizationRecordScopeWhere } from '../../common/organization-scope.helper';
import {
  assertRecordInScope,
  assertSameDigest,
  assertStillGranted,
  findSelfStaff,
  notFound,
  pageSize,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  workLeaveError,
  type LeaveHooks,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import {
  effectivePolicy,
  lockBalance,
  policyType,
} from './work-leave-leave-policy.helper';
import type {
  WorkLeaveCreateLeaveRequestDto,
  WorkLeaveLeaveAppealDto,
  WorkLeaveLeaveListQueryDto,
  WorkLeaveVersionedIntentDto,
} from './dto/work-leave-leave.dto';

/**
 * FR-011 / FR-012 / US-43.7: versioned leave requests. The requester is the
 * authenticated principal's own staff row. Days are derived (inclusive
 * calendar days, or 0.5 for a policy-allowed half day), never trusted from the
 * client. Evidence is a typed reference in the restricted leave_evidence
 * partition and is never projected by list reads: ordinary managers and
 * payroll see category and dates only.
 */

const DAY_MS = 86_400_000;

export function derivedDays(
  start: string,
  end: string,
  halfDay: boolean,
): Prisma.Decimal {
  if (halfDay) return new Prisma.Decimal('0.5');
  return new Prisma.Decimal(
    (toDateOnly(end).getTime() - toDateOnly(start).getTime()) / DAY_MS + 1,
  );
}

export async function createLeaveRequest(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveCreateLeaveRequestDto,
  hooks?: LeaveHooks,
) {
  const staff = await findSelfStaff(deps.prisma, actor);
  const digest = requestDigest(body);
  const prior = await deps.prisma.leave_requests.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    // The intent is the requester's own: another person's is not answered.
    assertSameDigest(prior.requester_user_id, actor.actorUserId);
    return projectLeaveRequest(prior, 'SELF');
  }
  if (
    body.end_date < body.start_date ||
    (body.half_day && body.start_date !== body.end_date)
  ) {
    return refuse(
      deps,
      actor,
      'leave.request',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const policy = await effectivePolicy(
    deps.prisma,
    actor.tenantId,
    staff.organization_id,
    body.start_date,
  );
  const type = policyType(policy, body.leave_type_code);
  if (!policy || !type)
    return refuse(
      deps,
      actor,
      'leave.request',
      ErrorCode.WORK_LEAVE_POLICY_NOT_CONFIGURED,
    );
  if (body.half_day && !type.half_days_allowed)
    return refuse(
      deps,
      actor,
      'leave.request',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  if (body.evidence && body.evidence.category !== type.evidence_category) {
    return refuse(
      deps,
      actor,
      'leave.request',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const days = derivedDays(
    body.start_date,
    body.end_date,
    body.half_day === true,
  );
  return deps.prisma.$transaction(async (tx) => {
    await hooks?.underLock(tx);
    const row = await tx.leave_requests.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        requester_user_id: actor.actorUserId,
        policy_version_id: policy.id,
        leave_type_code: type.code,
        category: type.category,
        start_date: toDateOnly(body.start_date),
        end_date: toDateOnly(body.end_date),
        days,
        reason: body.reason ?? null,
        state: 'REQUESTED',
        version: 1,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    if (body.evidence) {
      await tx.leave_evidence.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          leave_request_id: row.id,
          category: body.evidence.category,
          evidence_ref: body.evidence.evidence_ref,
        },
      });
    }
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'leave.requested',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return projectLeaveRequest(row, 'SELF');
  });
}

function decodeCursor(
  cursor: string | undefined,
): { at: Date; id: string } | null {
  if (!cursor) return null;
  const [at, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const date = new Date(at);
  if (!id || Number.isNaN(date.getTime()))
    throw new DomainException(
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
      'Invalid cursor',
    );
  return { at: date, id };
}

/** Keyset page (<= 100); `managed` is category-only (SC-005). */
export async function listLeaveRequests(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  query: WorkLeaveLeaveListQueryDto,
) {
  const take = pageSize(query.limit);
  const after = decodeCursor(query.cursor);
  let where: Prisma.leave_requestsWhereInput;
  if (query.scope === 'self') {
    const staff = await findSelfStaff(deps.prisma, actor);
    where = {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    };
  } else {
    const scope = await requireGrant(deps, actor, CAP.LEAVE_READ);
    const scoped = requiredOrganizationRecordScopeWhere(
      scope,
    ) as Prisma.leave_requestsWhereInput;
    where = {
      tenant_id: actor.tenantId,
      ...(Object.keys(scoped).length ? { AND: [scoped] } : {}),
    };
  }
  const rows = await deps.prisma.leave_requests.findMany({
    where: after
      ? {
          ...where,
          OR: [
            { created_at: { lt: after.at } },
            { created_at: after.at, id: { lt: after.id } },
          ],
        }
      : where,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
  });
  const page = rows.slice(0, take);
  const last = page[page.length - 1];
  return {
    items: page.map((r) =>
      projectLeaveRequest(r, query.scope === 'self' ? 'SELF' : 'MANAGER'),
    ),
    next_cursor:
      rows.length > take && last
        ? Buffer.from(`${last.created_at.toISOString()}|${last.id}`).toString(
            'base64url',
          )
        : null,
  };
}

/** Owner or an in-scope decider cancels; a debited request is refunded once. */
export async function cancelLeaveRequest(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  requestId: string,
  body: WorkLeaveVersionedIntentDto,
  hooks?: LeaveHooks,
) {
  const request = await deps.prisma.leave_requests.findFirst({
    where: { id: requestId, tenant_id: actor.tenantId },
  });
  if (!request) throw notFound();
  if (request.requester_user_id !== actor.actorUserId) {
    assertRecordInScope(
      await requireGrant(deps, actor, CAP.LEAVE_DECIDE),
      request.organization_id,
    );
  }
  const refundKey = await deps.prisma.leave_balance_ledger.findFirst({
    where: {
      tenant_id: actor.tenantId,
      staff_id: request.staff_id,
      intent_id: body.intent_id,
    },
  });
  if (refundKey && hooks)
    throw workLeaveError(ErrorCode.WORK_LEAVE_DECISION_EXISTS);
  if (
    refundKey ||
    (!hooks &&
      request.state === 'CANCELLED' &&
      request.version === body.expected_version + 1)
  ) {
    return projectLeaveRequest(request, 'SELF');
  }
  if (
    !['REQUESTED', 'APPROVED', 'PARTLY_APPROVED', 'APPEALED'].includes(
      request.state,
    )
  ) {
    return refuse(
      deps,
      actor,
      'leave.cancel',
      ErrorCode.WORK_LEAVE_STATE_INVALID,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    await lockBalance(
      tx,
      actor.tenantId,
      request.staff_id,
      request.leave_type_code,
    );
    if (request.requester_user_id !== actor.actorUserId)
      await assertStillGranted(
        deps,
        actor,
        CAP.LEAVE_DECIDE,
        request.organization_id,
        tx,
      );
    await hooks?.underLock(tx);
    const cas = await tx.leave_requests.updateMany({
      where: {
        id: request.id,
        tenant_id: actor.tenantId,
        organization_id: request.organization_id,
        version: body.expected_version,
      },
      data: {
        state: 'CANCELLED',
        version: body.expected_version + 1,
        updated_at: new Date(),
      },
    });
    if (cas.count !== 1)
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'Leave request changed; refresh',
      );
    const debits = await tx.leave_balance_ledger.aggregate({
      where: {
        tenant_id: actor.tenantId,
        organization_id: request.organization_id,
        staff_id: request.staff_id,
        leave_request_id: request.id,
      },
      _sum: { days: true },
    });
    const net = debits._sum.days ?? new Prisma.Decimal(0);
    if (net.lt(0)) {
      await tx.leave_balance_ledger.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: request.organization_id,
          staff_id: request.staff_id,
          leave_type_code: request.leave_type_code,
          policy_version_id: request.policy_version_id,
          entry_type: 'REFUND',
          days: net.negated(),
          leave_request_id: request.id,
          intent_id: body.intent_id,
          created_by: actor.actorUserId,
        },
      });
    }
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'UPDATE',
        resourceType: 'leave.cancelled',
        resourceId: request.id,
        schoolId: request.organization_id,
      },
      { tx },
    );
    return projectLeaveRequest({ ...request, state: 'CANCELLED' }, 'SELF');
  });
}

/** FR-011: the requester appeals a rejection or partial approval. */
export async function appealLeaveRequest(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  requestId: string,
  body: WorkLeaveLeaveAppealDto,
  hooks?: LeaveHooks,
) {
  const staff = await findSelfStaff(deps.prisma, actor);
  const request = await deps.prisma.leave_requests.findFirst({
    where: {
      id: requestId,
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
  });
  if (!request) throw notFound();
  if (
    !hooks &&
    request.state === 'APPEALED' &&
    request.version === body.expected_version + 1
  )
    return projectLeaveRequest(request, 'SELF');
  if (!['REJECTED', 'PARTLY_APPROVED'].includes(request.state))
    return refuse(
      deps,
      actor,
      'leave.appeal',
      ErrorCode.WORK_LEAVE_STATE_INVALID,
    );
  return deps.prisma.$transaction(async (tx) => {
    await hooks?.underLock(tx);
    const cas = await tx.leave_requests.updateMany({
      where: {
        id: request.id,
        tenant_id: actor.tenantId,
        organization_id: request.organization_id,
        version: body.expected_version,
      },
      data: {
        state: 'APPEALED',
        version: body.expected_version + 1,
        updated_at: new Date(),
      },
    });
    if (cas.count !== 1)
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'Leave request changed; refresh',
      );
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'UPDATE',
        resourceType: 'leave.appealed',
        resourceId: request.id,
        schoolId: request.organization_id,
      },
      { tx },
    );
    return projectLeaveRequest({ ...request, state: 'APPEALED' }, 'SELF');
  });
}

/** Restricted evidence: only an in-scope decider other than the requester; access audited. */
export async function readLeaveEvidence(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  requestId: string,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_DECIDE);
  const request = await deps.prisma.leave_requests.findFirst({
    where: { id: requestId, tenant_id: actor.tenantId },
    select: { id: true, organization_id: true, requester_user_id: true },
  });
  if (!request) throw notFound();
  assertRecordInScope(scope, request.organization_id);
  if (request.requester_user_id === actor.actorUserId)
    return refuse(
      deps,
      actor,
      'leave.evidence',
      ErrorCode.WORK_LEAVE_SEPARATION_OF_DUTIES,
    );
  await deps.audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.actorUserId,
      action: 'READ',
      resourceType: 'leave.evidence.read',
      resourceId: request.id,
      schoolId: request.organization_id,
    },
    { failClosed: true },
  );
  const rows = await deps.prisma.leave_evidence.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: request.organization_id,
      leave_request_id: request.id,
    },
    select: { category: true, evidence_ref: true, created_at: true },
    take: 10,
  });
  return { leave_request_id: request.id, evidence: rows };
}
