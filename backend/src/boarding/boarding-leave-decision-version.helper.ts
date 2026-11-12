import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * BP-BOARDING-LEAVE-APPROVE-001 (US-06.5 / FR-005): leave decisions are an
 * append-only version history in boarding_leave_decisions. A decision, appeal
 * or correction writes the next version and never edits an earlier one, so the
 * original decision stays retained. The unique (tenant_id, leave_id, version)
 * key is the compare-and-set: a concurrent writer that read the same base
 * version loses with STALE_VERSION.
 */

type Tx = Prisma.TransactionClient | PrismaService;

export type LeaveDecisionVersion = {
  version: number;
  kind: 'DECISION' | 'APPEAL' | 'CORRECTION';
  outcome: 'APPROVED' | 'REJECTED' | 'PENDING_REVIEW';
  decided_by: string;
  prior_decided_by: string | null;
};

export function conflictedReviewer() {
  return new ForbiddenException({
    code: 'CONFLICTED_REVIEWER',
    message: 'The original decider cannot decide this appeal or correction',
  });
}

export function staleVersion() {
  return new ConflictException({
    code: 'STALE_VERSION',
    message: 'The leave decision changed since it was read; reload and retry',
  });
}

/** The latest version of a leave, or null when no decision was recorded. */
export async function latestLeaveDecision(
  tx: Tx,
  tenantId: string,
  leaveId: string,
): Promise<LeaveDecisionVersion | null> {
  const row = await tx.boarding_leave_decisions.findFirst({
    where: { tenant_id: tenantId, leave_id: leaveId },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      kind: true,
      outcome: true,
      decided_by: true,
      prior_decided_by: true,
    },
  });
  if (!row) return null;
  return row as LeaveDecisionVersion;
}

/**
 * A fresh decision (approve/reject) after an appeal or correction is refused
 * when the actor is the original decider whose version was superseded.
 */
export async function assertNotOriginalDecider(
  tx: Tx,
  tenantId: string,
  leaveId: string,
  actorId: string,
): Promise<void> {
  const latest = await latestLeaveDecision(tx, tenantId, leaveId);
  if (
    latest &&
    latest.kind !== 'DECISION' &&
    latest.prior_decided_by === actorId
  ) {
    throw conflictedReviewer();
  }
}

/**
 * Appends the next version of a leave's decision history. The caller has
 * already checked the request scope and transitioned the request row.
 */
export async function appendLeaveDecisionVersion(
  tx: Tx,
  input: {
    tenantId: string;
    leaveId: string;
    kind: LeaveDecisionVersion['kind'];
    outcome: LeaveDecisionVersion['outcome'];
    reason: string;
    decidedBy: string;
    baseVersion: number | null;
    priorDecidedBy: string | null;
    intentId: string;
    effectDigest?: string | null;
  },
): Promise<number> {
  const latest = await latestLeaveDecision(tx, input.tenantId, input.leaveId);
  const next = (latest?.version ?? 0) + 1;
  try {
    await tx.boarding_leave_decisions.create({
      data: {
        tenant_id: input.tenantId,
        leave_id: input.leaveId,
        version: next,
        kind: input.kind,
        outcome: input.outcome,
        reason: input.reason,
        decided_by: input.decidedBy,
        base_version: input.baseVersion,
        prior_decided_by: input.priorDecidedBy,
        intent_id: input.intentId,
        effect_digest: input.effectDigest ?? null,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw staleVersion();
    }
    throw error;
  }
  return next;
}

/** A human approve/reject carries a fresh intent; it is not a replayable key. */
export function freshDecisionIntent(): string {
  return randomUUID();
}
