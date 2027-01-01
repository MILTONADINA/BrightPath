import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { leaveDecisionAllowed } from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  assertStillGranted,
  auditRefusal,
  isUniqueViolation,
  notFound,
  refuse,
  requestDigest,
  requireGrant,
  workLeaveError,
  type LeaveHooks,
  type WorkLeaveActor,
} from './work-leave-access.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import { lockBalance, sumBalance } from './work-leave-leave-policy.helper';
import type { WorkLeaveDecisionDto } from './dto/work-leave-leave.dto';

/**
 * FR-011 / FR-012 / US-43.7: the ONE leave decision operation (approve,
 * partly approve or reject; replaces the legacy separate reject/deny routes).
 *
 * One transaction: advisory lock on (staff, type) -> ledger SUM -> guard
 * (approved <= available, so the balance never goes negative under parallel
 * decisions) -> CAS on the request version -> decision row (unique per request
 * version: a double decision loses on the constraint) -> debit ledger entry.
 * A decision on an APPEALED request first refunds the prior decision's debit,
 * so the ledger always equals the effective state. Separation of duties and a
 * verified-unconflicted decider are required; an unknown conflict refuses.
 */

const DECIDABLE = ['REQUESTED', 'APPEALED'];

export async function decideLeave(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  requestId: string,
  body: WorkLeaveDecisionDto,
  hooks?: LeaveHooks,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_DECIDE);
  const request = await deps.prisma.leave_requests.findFirst({
    where: { id: requestId, tenant_id: actor.tenantId },
  });
  if (!request) throw notFound();
  assertRecordInScope(scope, request.organization_id);
  const digest = requestDigest({ requestId, ...body });
  const prior = await deps.prisma.leave_decisions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    // Lost response: the replay returns the committed decision (no second debit).
    assertSameDigest(prior.request_digest, digest);
    // The intent is the decider's own: another person's is not answered.
    assertSameDigest(prior.decided_by, actor.actorUserId);
    return projectDecision(prior);
  }
  // Nobody decides their own leave, whoever filed it.
  const subject = await deps.prisma.staff.findFirst({
    where: { id: request.staff_id, tenant_id: actor.tenantId },
    select: { user_id: true },
  });
  if (!subject || subject.user_id === actor.actorUserId)
    return refuse(
      deps,
      actor,
      'leave.decide',
      ErrorCode.WORK_LEAVE_SEPARATION_OF_DUTIES,
    );
  // A LEGACY-provenance request has no signed policy version: nothing debits
  // the ledger until the school publishes one (O-43-1(a)).
  if (request.policy_version_id === null)
    return refuse(
      deps,
      actor,
      'leave.decide',
      ErrorCode.WORK_LEAVE_POLICY_NOT_CONFIGURED,
    );
  if (!DECIDABLE.includes(request.state))
    return refuse(
      deps,
      actor,
      'leave.decide',
      ErrorCode.WORK_LEAVE_DECISION_EXISTS,
    );
  const conflicted = await deps.ports.conflicts.isConflicted(
    actor.tenantId,
    actor.actorUserId,
    request.staff_id,
    'LEAVE_DECISION',
  );
  const approvedDays =
    body.outcome === 'APPROVED'
      ? new Prisma.Decimal(request.days)
      : body.outcome === 'PARTLY_APPROVED'
        ? new Prisma.Decimal(body.approved_days ?? '0')
        : new Prisma.Decimal(0);
  const appealOf =
    request.state === 'APPEALED'
      ? await deps.prisma.leave_decisions.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: request.organization_id,
            leave_request_id: request.id,
          },
          orderBy: { request_version: 'desc' },
          select: { id: true, approved_days: true },
        })
      : null;
  try {
    return await deps.prisma.$transaction(async (tx) => {
      await lockBalance(
        tx,
        actor.tenantId,
        request.staff_id,
        request.leave_type_code,
      );
      await assertStillGranted(
        deps,
        actor,
        CAP.LEAVE_DECIDE,
        request.organization_id,
        tx,
      );
      await hooks?.underLock(tx);
      const priorDebit = appealOf
        ? new Prisma.Decimal(appealOf.approved_days)
        : new Prisma.Decimal(0);
      const available = hooks?.available
        ? await hooks.available(tx)
        : (
            await sumBalance(
              tx,
              actor.tenantId,
              request.organization_id,
              request.staff_id,
              request.leave_type_code,
            )
          ).plus(priorDebit);
      const verdict = leaveDecisionAllowed({
        requesterUserId: request.requester_user_id,
        deciderUserId: actor.actorUserId,
        conflicted,
        outcome: body.outcome,
        requestedDays: new Prisma.Decimal(request.days),
        approvedDays,
        available,
      });
      if (!verdict.ok) {
        // Signal `leave balance/conflict/cutoff mismatch` (code only).
        throw workLeaveError(
          verdict.code,
          verdict.code === 'WORK_LEAVE.BALANCE.INSUFFICIENT'
            ? `Available balance is ${available.toFixed(2)} days`
            : undefined,
        );
      }
      const cas = await tx.leave_requests.updateMany({
        where: {
          id: request.id,
          tenant_id: actor.tenantId,
          organization_id: request.organization_id,
          version: body.expected_version,
          state: { in: DECIDABLE },
        },
        data: {
          state: body.outcome,
          version: body.expected_version + 1,
          updated_at: new Date(),
        },
      });
      if (cas.count !== 1)
        throw new DomainException(
          ErrorCode.WORK_LEAVE_VERSION_STALE,
          'Leave request changed; refresh',
        );
      const decision = await tx.leave_decisions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: request.organization_id,
          leave_request_id: request.id,
          request_version: body.expected_version,
          outcome: body.outcome,
          approved_days: approvedDays,
          reason: body.reason,
          decided_by: actor.actorUserId,
          appeal_of_id: appealOf?.id ?? null,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      const ledger = {
        tenant_id: actor.tenantId,
        organization_id: request.organization_id,
        staff_id: request.staff_id,
        leave_type_code: request.leave_type_code,
        policy_version_id: request.policy_version_id,
        leave_request_id: request.id,
        decision_id: decision.id,
        created_by: actor.actorUserId,
      };
      if (priorDebit.gt(0)) {
        await tx.leave_balance_ledger.create({
          data: {
            ...ledger,
            entry_type: 'REFUND',
            days: priorDebit,
            intent_id: deriveIntent(body.intent_id, 'refund'),
          },
        });
      }
      if (approvedDays.gt(0)) {
        await tx.leave_balance_ledger.create({
          data: {
            ...ledger,
            entry_type: 'DEBIT',
            days: approvedDays.negated(),
            intent_id: body.intent_id,
          },
        });
      }
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'leave.decided',
          resourceId: decision.id,
          schoolId: request.organization_id,
        },
        { tx },
      );
      return projectDecision(decision);
    });
  } catch (error) {
    if (error instanceof DomainException) {
      await auditRefusal(deps, actor, 'leave.decide', String(error.code));
      throw error;
    }
    if (isUniqueViolation(error)) {
      await auditRefusal(
        deps,
        actor,
        'leave.decide',
        ErrorCode.WORK_LEAVE_DECISION_EXISTS,
      );
      throw new DomainException(
        ErrorCode.WORK_LEAVE_DECISION_EXISTS,
        'This request version already has a decision',
      );
    }
    throw error;
  }
}

/** Deterministic companion intent for the refund entry of an appeal decision. */
export function deriveIntent(intentId: string, purpose: string): string {
  const hex = createHash('sha256')
    .update(`${intentId}:${purpose}`)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function projectDecision(row: {
  id: string;
  leave_request_id: string;
  request_version: number;
  outcome: string;
  approved_days: Prisma.Decimal;
  reason: string;
  appeal_of_id: string | null;
  created_at: Date;
}) {
  return {
    id: row.id,
    leave_request_id: row.leave_request_id,
    request_version: row.request_version,
    outcome: row.outcome,
    approved_days: new Prisma.Decimal(row.approved_days).toFixed(2),
    reason: row.reason,
    appeal_of_id: row.appeal_of_id,
    decided_at: row.created_at.toISOString(),
  };
}
