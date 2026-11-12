import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  partitionWithdrawal,
  type LearnerRecordFact,
  type MembershipKind,
} from '../common/graph-domain-persistence-policy-helper';
import { applyActiveTransition } from './enrollment-status-guard';
import { auditStatus } from './enrollment-status-audit.helper';
import type { EnrolmentExitCtx, StoredEndEvent, StoredExit } from './enrolment-exit-scope.helper';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';

export interface EnrolmentExitWrite {
  ctx: EnrolmentExitCtx;
  dto: WithdrawEnrollmentDto;
  digest: string;
  effectiveAt: Date;
  /** Tenant-local civil day of effective_at, for the @db.Date end columns. */
  effectiveDay: Date;
  now: Date;
}

/**
 * Bed and transport memberships close only when this enrolment is the
 * learner's last active one; another active enrolment keeps them open.
 */
async function activeMembershipFacts(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentExitCtx,
): Promise<LearnerRecordFact[]> {
  const facts: LearnerRecordFact[] = [
    { kind: 'enrolment', id: ctx.enrolmentId, active: true },
  ];
  const otherActive = await tx.student_enrollments.count({
    where: {
      tenant_id: ctx.tenantId,
      student_id: ctx.studentId,
      id: { not: ctx.enrolmentId },
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
    },
  });
  if (otherActive > 0) return facts;
  const learner = { tenant_id: ctx.tenantId, student_id: ctx.studentId };
  const beds = await tx.bed_allocations.findMany({
    where: { ...learner, status: 'occupied' },
    select: { id: true },
    take: 100,
  });
  const transport = await tx.transport_assignments.findMany({
    where: { ...learner, is_active: true },
    select: { id: true },
    take: 100,
  });
  for (const bed of beds) facts.push({ kind: 'bed', id: bed.id, active: true });
  for (const seat of transport) {
    facts.push({ kind: 'transport', id: seat.id, active: true });
  }
  return facts;
}

async function closeMembership(
  tx: Prisma.TransactionClient,
  w: EnrolmentExitWrite,
  kind: MembershipKind,
  id: string,
): Promise<void> {
  const learner = { tenant_id: w.ctx.tenantId, student_id: w.ctx.studentId };
  if (kind === 'enrolment') {
    // Status-scoped compare-and-set: a terminal enrolment answers 409.
    await applyActiveTransition(tx, w.ctx.tenantId, id, {
      status: 'withdrawn',
      updated_at: w.now,
    });
  } else if (kind === 'bed') {
    await tx.bed_allocations.updateMany({
      where: { ...learner, id, status: 'occupied' },
      data: { status: 'vacated', deallocation_date: w.effectiveDay, updated_at: w.now },
    });
  } else {
    await tx.transport_assignments.updateMany({
      where: { ...learner, id, is_active: true },
      data: { is_active: false, end_date: w.effectiveDay, updated_at: w.now },
    });
  }
}

/**
 * BP-PROGRESSION-WITHDRAW-001: in ONE transaction close only the active
 * operational memberships, append the exit and one end event per closed
 * membership, and write the official-record audit row. Financial, academic,
 * audit and obligation rows are never read for writing here.
 */
export async function writeEnrolmentExit(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  w: EnrolmentExitWrite,
): Promise<{ exit: StoredExit; events: StoredEndEvent[] }> {
  const { close } = partitionWithdrawal(await activeMembershipFacts(tx, w.ctx));
  for (const record of close) {
    await closeMembership(tx, w, record.kind as MembershipKind, record.id);
  }
  const scope = {
    tenant_id: w.ctx.tenantId,
    organization_id: w.ctx.organizationId,
  };
  const exit = await tx.enrolment_exits.create({
    data: {
      ...scope,
      enrolment_id: w.ctx.enrolmentId,
      student_id: w.ctx.studentId,
      effective_at: w.effectiveAt,
      reason_code: w.dto.reason_code,
      reason_text: w.dto.reason_text ?? null,
      intent_id: w.dto.intent_id,
      request_digest: w.digest,
      actor_id: w.ctx.actorId,
    },
  });
  const events: StoredEndEvent[] = close.map((record) => ({
    membership_kind: record.kind,
    membership_id: record.id,
    ended_at: w.effectiveAt,
  }));
  if (events.length > 0) {
    await tx.membership_end_events.createMany({
      data: events.map((event) => ({
        ...scope,
        exit_id: exit.id,
        reason_code: w.dto.reason_code,
        ...event,
      })),
    });
  }
  await auditStatus(audit, tx, w.ctx.tenantId, w.ctx.enrolmentId, 'withdrawn', w.ctx.actorId);
  return { exit, events };
}
