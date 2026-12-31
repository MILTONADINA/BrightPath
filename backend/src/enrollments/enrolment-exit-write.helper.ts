import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  partitionWithdrawal,
  type LearnerRecordFact,
  type MembershipKind,
} from '../common/graph-domain-persistence-policy-helper';
import { applyActiveTransition } from './enrollment-status-guard';
import { auditStatus } from './enrollment-status-audit.helper';
import type {
  EnrolmentExitCtx,
  StoredEndEvent,
  StoredExit,
} from './enrolment-exit-scope.helper';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { intentReused } from '../domain-persistence/domain-persistence-identity.helper';
import {
  appendMembershipEnd,
  findMembershipEnd,
  lockLearnerEnds,
  membershipExitOf,
  openMembershipIds,
} from '../enrolment-read/membership-exit.helper';
import { loadMembershipFacts } from '../enrolment-read/membership-facts.helper';
import { hasMembershipStore } from '../enrolment-read/membership-store';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';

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
 * BP-BLUEPRINT-0213-R01 / 0557 / 0210-R04: the ONLY inputs a withdrawal
 * accepts. No allegation, exclusion, exit-interview, score, attendance,
 * balance, refund or transcript input exists; any other key is refused even
 * if a caller bypasses the global ValidationPipe whitelist.
 */
export const WITHDRAWAL_INPUT_KEYS = [
  'effective_at',
  'reason_code',
  'reason_text',
  'intent_id',
] as const;

export function assertMinimalWithdrawalInput(dto: object): void {
  const extra = Object.keys(dto).filter(
    (key) => !(WITHDRAWAL_INPUT_KEYS as readonly string[]).includes(key),
  );
  if (extra.length > 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Withdrawal accepts only effective_at, reason_code, reason_text and intent_id',
    );
  }
}

/**
 * Every Prisma model the withdrawal transaction may touch. Invoices,
 * payments, settlements, refunds, grades, report cards, attendance, library
 * loans, transcripts, progression decisions and audit history are absent BY
 * DESIGN (FR-010, BP-BLUEPRINT-0557): withdrawal neither settles nor erases an
 * obligation, never issues a transcript, and is never triggered by, nor
 * triggers, a score, attendance or balance change (0210-R04). The audit row is
 * appended through AuditService on the same transaction.
 */
export const WITHDRAWAL_TX_MODELS = [
  'student_enrollments',
  'bed_allocations',
  'transport_assignments',
  'enrolment_exits',
  'membership_end_events',
  'enrolment_membership_ends',
  // Read only, to decide what a withdrawal ends (feature 96 FR-014): the
  // memberships, their year, and (membership withdrawal) their placement.
  'enrolment_memberships',
  'academic_calendar_versions',
  'cohort_section_link_versions',
  'class_sections',
] as const;

/** The academic year of the legacy row being withdrawn. */
async function legacyYear(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentExitCtx,
): Promise<string | undefined> {
  const row = await tx.student_enrollments.findFirst({
    where: { id: ctx.enrolmentId, tenant_id: ctx.tenantId },
    select: { academic_year_id: true },
  });
  return row?.academic_year_id;
}

/**
 * FR-014: a legacy withdrawal also ends the learner's open memberships of that
 * academic year, so the learner does not stay current through the other store.
 */
async function endMembershipsOfLegacyExit(
  tx: Prisma.TransactionClient,
  w: EnrolmentExitWrite,
): Promise<string[]> {
  if (!hasMembershipStore(tx)) return [];
  await lockLearnerEnds(tx, w.ctx, w.ctx.studentId);
  const year = await legacyYear(tx, w.ctx);
  if (!year) return [];
  const ids = await openMembershipIds(tx, w.ctx, w.ctx.studentId, year);
  for (const membershipId of ids) {
    await appendMembershipEnd(tx, {
      ...endFactOf(w),
      membershipId,
      // Beds and seats of a legacy withdrawal are on membership_end_events.
      closedBedIds: [],
      closedTransportIds: [],
    });
  }
  return ids;
}

function endFactOf(w: EnrolmentExitWrite) {
  return {
    tenantId: w.ctx.tenantId,
    organizationId: w.ctx.organizationId,
    endedOn: w.effectiveDay,
    effectiveAt: w.effectiveAt,
    reasonCode: w.dto.reason_code,
    reasonText: w.dto.reason_text ?? null,
    intentId: w.dto.intent_id,
    digest: w.digest,
    actorId: w.ctx.actorId,
  };
}

/**
 * Withdrawal of a membership: one appended end fact, never an update of the
 * membership. A replay of the same intent returns the stored fact.
 */
async function writeMembershipExit(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  w: EnrolmentExitWrite,
): Promise<{ exit: StoredExit; events: StoredEndEvent[] }> {
  if (!hasMembershipStore(tx)) throw new Error('membership store unavailable');
  await lockLearnerEnds(tx, w.ctx, w.ctx.studentId);
  const prior = await findMembershipEnd(tx, w.ctx, {
    intent_id: w.dto.intent_id,
  });
  if (prior) {
    if (
      prior.membership_id !== w.ctx.enrolmentId ||
      prior.request_digest !== w.digest
    ) {
      throw intentReused();
    }
    const stored = membershipExitOf(prior);
    return { exit: stored, events: stored.events };
  }
  if (
    await findMembershipEnd(tx, w.ctx, { membership_id: w.ctx.enrolmentId })
  ) {
    throw new DomainException(
      ErrorCode.ENROLMENT_EXIT_NOT_ACTIVE,
      'Enrollment already has a recorded exit',
    );
  }
  const { close } = partitionWithdrawal(await activeMembershipFacts(tx, w.ctx));
  const holdings = close.flatMap<{ kind: MembershipKind; id: string }>(
    ({ kind, id }) =>
      kind === 'bed' || kind === 'transport' ? [{ kind, id }] : [],
  );
  for (const record of holdings) {
    await closeMembership(tx, w, record.kind, record.id);
  }
  const end = await appendMembershipEnd(tx, {
    ...endFactOf(w),
    membershipId: w.ctx.enrolmentId,
    closedBedIds: holdings.filter((r) => r.kind === 'bed').map((r) => r.id),
    closedTransportIds: holdings
      .filter((r) => r.kind === 'transport')
      .map((r) => r.id),
  });
  await auditStatus(
    audit,
    tx,
    w.ctx.tenantId,
    w.ctx.enrolmentId,
    'withdrawn',
    w.ctx.actorId,
  );
  const stored = membershipExitOf(end);
  return { exit: stored, events: stored.events };
}

/**
 * The learner-years whose legacy rows are no longer another active enrolment
 * once this membership ends, including its own year while it is still unplaced.
 */
async function yearsEndedBy(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentExitCtx,
) {
  const facts = await loadMembershipFacts(tx, {
    ...ctx,
    learnerIds: [ctx.studentId],
  });
  const own = [...facts.placed, ...facts.unplaced].find(
    (m) => m.membershipId === ctx.enrolmentId,
  );
  return own
    ? [
        ...facts.superseded,
        { learnerId: ctx.studentId, academicYearId: own.academicYearId },
      ]
    : facts.superseded;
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
  // An old row the membership store hides is no other active enrolment.
  const superseded = hasMembershipStore(tx) ? await yearsEndedBy(tx, ctx) : [];
  const otherActive = await tx.student_enrollments.count({
    where: excludingSuperseded(
      {
        tenant_id: ctx.tenantId,
        student_id: ctx.studentId,
        id: { not: ctx.enrolmentId },
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
      },
      superseded,
    ),
  });
  if (otherActive > 0) return facts;
  // Another membership still open keeps the learner's bed and seat.
  if (hasMembershipStore(tx)) {
    const open = await openMembershipIds(tx, ctx, ctx.studentId);
    const ending =
      ctx.store === 'membership'
        ? [ctx.enrolmentId]
        : await openMembershipIds(
            tx,
            ctx,
            ctx.studentId,
            await legacyYear(tx, ctx),
          );
    if (open.some((id) => !ending.includes(id))) return facts;
  }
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
    await applyActiveTransition(
      tx,
      w.ctx.tenantId,
      id,
      { status: 'withdrawn', updated_at: w.now },
      'allow',
    );
  } else if (kind === 'bed') {
    await tx.bed_allocations.updateMany({
      where: { ...learner, id, status: 'occupied' },
      data: {
        status: 'vacated',
        deallocation_date: w.effectiveDay,
        updated_at: w.now,
      },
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
  if (w.ctx.store === 'membership') return writeMembershipExit(tx, audit, w);
  if (hasMembershipStore(tx)) {
    await lockLearnerEnds(tx, w.ctx, w.ctx.studentId);
  }
  const { close } = partitionWithdrawal(await activeMembershipFacts(tx, w.ctx));
  for (const record of close) {
    await closeMembership(tx, w, record.kind as MembershipKind, record.id);
  }
  const ended = await endMembershipsOfLegacyExit(tx, w);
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
  const events: StoredEndEvent[] = [
    ...close.map((record) => ({
      membership_kind: record.kind,
      membership_id: record.id,
    })),
    ...ended.map((id) => ({
      membership_kind: 'enrolment',
      membership_id: id,
    })),
  ].map((event) => ({ ...event, ended_at: w.effectiveAt }));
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
  await auditStatus(
    audit,
    tx,
    w.ctx.tenantId,
    w.ctx.enrolmentId,
    'withdrawn',
    w.ctx.actorId,
  );
  return { exit, events };
}
