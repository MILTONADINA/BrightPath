import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  appendLeaveDecisionVersion,
  conflictedReviewer,
  latestLeaveDecision,
  staleVersion,
} from './boarding-leave-decision-version.helper';

/**
 * BP-BOARDING-LEAVE-APPROVE-001 / LEAVE-APPROVE-AC-001 (US-06.5, FR-005): an
 * appeal or correction reopens a decided leave as a NEW linked decision
 * version. The superseded version is retained, base_version must match the
 * current version (else STALE_VERSION), and the original decider cannot take
 * the review. The leave returns to pending and only a fresh approve (through
 * the custody and policy checks) or reject can decide it.
 */

export type LeaveReviewKind = 'APPEAL' | 'CORRECTION';

export type LeaveReviewInput = {
  id: string;
  tenantId: string;
  actorId: string;
  kind: LeaveReviewKind;
  reason: string;
  baseVersion: number;
  intentId: string;
};

/** Which decided states each review kind may reopen. */
const REVIEWABLE: Record<LeaveReviewKind, readonly string[]> = {
  APPEAL: ['rejected'],
  CORRECTION: ['approved', 'rejected'],
};

export async function reopenLeaveForReview(
  prisma: PrismaService,
  input: LeaveReviewInput,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const { id, tenantId, actorId, kind } = input;
  const students = boardingStudentWhere(tenantId, scope);
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: { status: true },
    });
    if (!request) throw new NotFoundException('Exeat request not found');

    // Replay of the same intent on the same leave returns the current state.
    const replay = await tx.boarding_leave_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intentId },
      select: { leave_id: true, kind: true },
    });
    if (replay) {
      if (replay.leave_id !== id || replay.kind === 'DECISION') {
        throw new ConflictException({
          code: 'INTENT_CONFLICT',
          message: 'Intent was used for a different operation',
        });
      }
      return tx.exeat_requests.findFirst({
        where: { id, tenant_id: tenantId, students },
      });
    }

    const status = request.status ?? '';
    if (!REVIEWABLE[kind].includes(status)) {
      throw new ConflictException({
        code: 'NOT_REVIEWABLE',
        message: `A leave in state ${status || 'unknown'} cannot be ${kind.toLowerCase()}d`,
      });
    }
    const current = await latestLeaveDecision(tx, tenantId, id);
    if (!current) {
      throw new ConflictException({
        code: 'NO_DECISION_RECORD',
        message: 'No decision version was recorded for this leave',
      });
    }
    if (input.baseVersion !== current.version) throw staleVersion();
    if (current.decided_by === actorId) throw conflictedReviewer();

    await appendLeaveDecisionVersion(tx, {
      tenantId,
      leaveId: id,
      kind,
      outcome: 'PENDING_REVIEW',
      reason: input.reason,
      decidedBy: actorId,
      baseVersion: input.baseVersion,
      priorDecidedBy: current.decided_by,
      intentId: input.intentId,
    });
    const transitioned = await tx.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status,
        students,
      },
      data: {
        status: 'pending',
        approved_by: null,
        approved_at: null,
        appeal_reason: input.reason,
        appealed_at: new Date(),
      },
    });
    if (transitioned.count === 0) throw staleVersion();
    return tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  });
}
