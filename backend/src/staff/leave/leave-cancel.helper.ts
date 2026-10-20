import { assertSameLeaf } from '../work-and-leave-leaf.helper';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  WL_CODES,
  classifyReplay,
  formatDays,
  fromDbDate,
  planLeaveCancel,
  planLeaveDecision,
  requestDigest,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  HR_ROLES,
  WorkLeaveException,
  translateWorkLeaveError,
} from '../dto/work-and-leave.dto';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { isSelf } from '../work-and-leave-kernel.helper';
import { LeaveStatus } from './dto/create-leave-request.dto';
import {
  LeaveBalanceTxHelper,
  type LeaveDeps,
} from './leave-balance-tx.helper';

type Tx = Prisma.TransactionClient;

type Head = NonNullable<
  Awaited<ReturnType<Tx['staff_leave_requests']['findFirst']>>
>;

const SYSTEM = 'legacy';

/** Requested days of a head row: exact decimal, falling back to the legacy Int. */
function requestedDays(head: Head): string {
  return head.requested_days?.toFixed(2) ?? formatDays(head.total_days * 100);
}

/**
 * The snapshot a decision is taken ON. Requests that predate the migration
 * backfill have none yet, so it is written lazily from the head row.
 */
async function versionRowOf(
  tx: Tx,
  head: Head,
  organizationId: string,
  requesterUserId: string,
) {
  const existing = await tx.leave_request_versions.findFirst({
    where: {
      tenant_id: head.tenant_id,
      leave_request_id: head.id,
      version: head.version,
    },
  });
  if (existing) return existing;
  return tx.leave_request_versions.create({
    data: {
      tenant_id: head.tenant_id,
      organization_id: organizationId,
      leave_request_id: head.id,
      staff_id: head.staff_id,
      version: head.version,
      state: head.status ?? LeaveStatus.PENDING,
      leave_type_ref: head.leave_type,
      start_date: head.start_date,
      end_date: head.end_date,
      requested_days: requestedDays(head),
      decided_days: head.decided_days,
      reason_category: head.reason_category,
      created_by: head.approved_by ?? requesterUserId,
      intent_id: randomUUID(),
      request_digest: SYSTEM,
    },
  });
}

async function organizationOf(tx: Tx, head: Head): Promise<string> {
  if (head.organization_id) return head.organization_id;
  const staff = await tx.staff.findFirst({
    where: {
      id: head.staff_id,
      tenant_id: head.tenant_id,
      deleted_at: null,
    },
    select: { organization_id: true },
  });
  if (!staff) throw new NotFoundException('Leave request not found');
  return staff.organization_id;
}

/**
 * The caller's authority was checked for ONE school. A request that already
 * sits in another school is refused before anything is read or written; a
 * pre-backfill row with no school yet carries none to contradict it.
 */
function assertAuthorisedLeaf(
  head: Head,
  authorised: string,
  code: typeof WL_CODES.LEAVE_STALE_VERSION | typeof WL_CODES.LEAVE_TERMINAL,
): void {
  if (head.organization_id && head.organization_id !== authorised) {
    throw new WorkLeaveException(
      code,
      409,
      'The request changed after you opened it.',
      { current_version: head.version },
    );
  }
}

/**
 * The school the write lands under is the one the caller was authorised for.
 * A request with no school yet resolves to its staff member's current school
 * inside the transaction; if that is not the authorised school (a transfer
 * since authorisation) nothing is written.
 */
async function resolveAuthorisedLeaf(
  tx: Tx,
  head: Head,
  authorised: string,
  code: typeof WL_CODES.LEAVE_STALE_VERSION | typeof WL_CODES.LEAVE_TERMINAL,
): Promise<string> {
  const resolved = await organizationOf(tx, head);
  if (resolved !== authorised) {
    throw new WorkLeaveException(
      code,
      409,
      'The request changed after you opened it.',
      { current_version: head.version },
    );
  }
  return resolved;
}

/**
 * A request that names a decider (the confidential-evidence rule) is decided,
 * or cancelled on the school's behalf, only by that person. An HR role of the
 * leaf may stand in when the designated decider cannot act; that is an explicit
 * fallback, audited with the name of who was stood in for. Anyone else is told
 * the request is assigned to another decider. A request that names nobody is
 * decided by whoever holds the leaf's decision scope (asserted by the caller).
 */
async function designatedFallback(
  deps: LeaveDeps,
  tenantId: string,
  actorUserId: string,
  organizationId: string,
  designated: string | null | undefined,
): Promise<string | null> {
  if (!designated || designated === actorUserId) return null;
  const hr = await deps.selfStaff.managedScope(tenantId, actorUserId, HR_ROLES);
  if (!hr.leaves.includes(organizationId)) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_NOT_DESIGNATED,
      403,
      'This request is assigned to another decider.',
    );
  }
  return designated;
}

/**
 * The payroll cutoff is a fact of the frozen payroll cohort, which BPA-PAYROLL
 * owns and which does not exist yet: no cohort or cutoff date is readable here.
 * Until a profile supplies one (DecideInput.cutoffPassed), this pipeline
 * honestly records `cutoff_applied = false`; the rule itself (the approved
 * portion stays effective at the cutoff, payroll reads only that portion) is
 * the policy-only planLeaveDecision input, proved on the pure function.
 */
const NO_CUTOFF_SOURCE = false;

export interface DecideInput {
  tenantId: string;
  /** The school the caller's authority was checked against; the write is bound to it. */
  organizationId: string;
  requestId: string;
  deciderUserId: string;
  requesterUserId: string;
  decision: 'APPROVED' | 'PARTIAL' | 'REJECTED';
  approvedDays?: string;
  reason?: string | null;
  /** Version the decider reviewed; absent for the deprecated one-click routes. */
  expectedVersion?: number;
  halfDaysAllowed: boolean;
  /** The designated decider an HR role stood in for (audited), if any. */
  fallbackFor?: string | null;
  /** Whether the payroll cutoff has passed; supplied by a profile that has one. */
  cutoffPassed?: boolean;
  intentId: string;
  digest: string;
}

/**
 * Decide one leave request: ONE effective decision per version, ONE ledger
 * entry, ONE new request version, in the caller's transaction. The advisory lock
 * serialises deciders per (staff, leave type); the head row is
 * compare-and-swapped on (version, status), so the loser of a race gets a
 * conflict naming the state the winner left, never a second debit.
 */
export async function decideLeaveRequestTx(
  tx: Tx,
  ledger: LeaveBalanceTxHelper,
  i: DecideInput,
) {
  const where = { id: i.requestId, tenant_id: i.tenantId };
  const replay = await tx.leave_decisions.findFirst({
    where: { tenant_id: i.tenantId, intent_id: i.intentId },
  });
  assertSameLeaf(replay, i.organizationId);
  if (replay) {
    classifyReplay(replay.request_digest, i.digest);
    return tx.staff_leave_requests.findFirst({ where });
  }
  const head = await tx.staff_leave_requests.findFirst({ where });
  if (!head) throw new NotFoundException('Leave request not found');
  if (i.expectedVersion !== undefined && head.version !== i.expectedVersion) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_STALE_VERSION,
      409,
      'The request changed after you opened it.',
      {
        expected_version: i.expectedVersion,
        current_version: head.version,
        status: head.status,
      },
    );
  }
  if (head.status !== LeaveStatus.PENDING) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_STALE_VERSION,
      409,
      'This request was already decided.',
      { current_version: head.version, status: head.status },
    );
  }
  assertAuthorisedLeaf(head, i.organizationId, WL_CODES.LEAVE_STALE_VERSION);
  const organizationId = await resolveAuthorisedLeaf(
    tx,
    head,
    i.organizationId,
    WL_CODES.LEAVE_STALE_VERSION,
  );
  await ledger.lock(
    tx,
    i.tenantId,
    organizationId,
    head.staff_id,
    head.leave_type,
  );
  const balance = await ledger.balance(
    tx,
    i.tenantId,
    organizationId,
    head.staff_id,
    head.leave_type,
  );
  const plan = planLeaveDecision({
    decision: i.decision,
    requested_days: requestedDays(head),
    approved_days: i.approvedDays,
    balance_days: balance.days,
    half_days_allowed: i.halfDaysAllowed,
    reason: i.reason ?? undefined,
    requester_user_id: i.requesterUserId,
    decider_user_id: i.deciderUserId,
    cutoff_passed: i.cutoffPassed ?? NO_CUTOFF_SOURCE,
  });
  // The write is a compare-and-swap on the leaf too: the caller's authority was
  // checked for the leaf in `i.organizationId` before the transaction opened, so
  // a request that no longer sits in it matches nothing instead of being written to.
  const now = new Date();
  const granted = plan.request_state !== 'rejected';
  const moved = await tx.staff_leave_requests.updateMany({
    where: {
      ...where,
      OR: [{ organization_id: i.organizationId }, { organization_id: null }],
      version: head.version,
      status: LeaveStatus.PENDING,
    },
    data: {
      status: plan.request_state,
      version: head.version + 1,
      decided_days: plan.approved_days,
      approved_by: i.deciderUserId,
      approved_at: granted ? now : null,
      rejection_reason: granted ? null : (i.reason ?? null),
      updated_at: now,
    },
  });
  if (moved.count !== 1) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_STALE_VERSION,
      409,
      'The request changed after you opened it.',
      { current_version: head.version },
    );
  }
  const decided = await versionRowOf(
    tx,
    head,
    organizationId,
    i.requesterUserId,
  );
  await tx.leave_decisions.create({
    data: {
      tenant_id: i.tenantId,
      organization_id: organizationId,
      leave_request_id: head.id,
      leave_request_version_id: decided.id,
      staff_id: head.staff_id,
      decision: i.decision,
      approved_days: plan.approved_days,
      requested_by_user_id: i.requesterUserId,
      decided_by: i.deciderUserId,
      reason: i.reason ?? null,
      cutoff_applied: plan.effective_at_cutoff,
      intent_id: i.intentId,
      request_digest: i.digest,
    },
  });
  await tx.leave_request_versions.create({
    data: {
      tenant_id: i.tenantId,
      organization_id: organizationId,
      leave_request_id: head.id,
      staff_id: head.staff_id,
      version: head.version + 1,
      state: plan.request_state,
      leave_type_ref: head.leave_type,
      start_date: head.start_date,
      end_date: head.end_date,
      requested_days: requestedDays(head),
      decided_days: plan.approved_days,
      reason_category: head.reason_category,
      created_by: i.deciderUserId,
      intent_id: i.intentId,
      request_digest: i.digest,
    },
  });
  if (plan.ledger_entry) {
    await ledger.post(tx, {
      tenantId: i.tenantId,
      organizationId,
      staffId: head.staff_id,
      leaveType: head.leave_type,
      entryType: 'DEBIT',
      days: plan.ledger_entry.days,
      provenance: 'MANUAL',
      requestVersionId: decided.id,
      effectiveOn: fromDbDate(head.start_date) as string,
      intentId: i.intentId,
      createdBy: i.deciderUserId,
    });
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: i.tenantId,
      user_id: i.deciderUserId,
      action: 'leave.decided',
      resource_type: 'staff_leave_request',
      resource_id: head.id,
      changes: {
        decision: i.decision,
        approved_days: plan.approved_days,
        version: head.version + 1,
        ...(i.fallbackFor ? { fallback_for: i.fallbackFor } : {}),
      },
      status: 'success',
    },
  });
  return tx.staff_leave_requests.findFirst({ where });
}

export interface CancelInput {
  tenantId: string;
  /** The school the caller's authority was checked against; the write is bound to it. */
  organizationId: string;
  requestId: string;
  actorUserId: string;
  requesterUserId: string;
  /** School-local calendar day the refund takes effect. */
  today: string;
  /** The designated decider an HR role stood in for (audited), if any. */
  fallbackFor?: string | null;
  intentId: string;
  digest: string;
}

/**
 * Cancel a request race-safely inside the caller's transaction. The state that
 * gets refunded is the head row's ACTUAL state at the compare-and-swap, never a
 * pre-read snapshot (a concurrent decision can commit between a read and the
 * write): only the winner of two concurrent cancels transitions and refunds, so
 * a debit is refunded exactly once.
 */
export async function cancelLeaveRequestTx(
  tx: Tx,
  ledger: LeaveBalanceTxHelper,
  i: CancelInput,
) {
  const where = { id: i.requestId, tenant_id: i.tenantId };
  const head = await tx.staff_leave_requests.findFirst({ where });
  if (!head) throw new NotFoundException('Leave request not found');
  // A retry of the same intent returns the committed cancellation, no 2nd refund.
  const replay = await tx.leave_decisions.findFirst({
    where: { tenant_id: i.tenantId, intent_id: i.intentId },
  });
  assertSameLeaf(replay, i.organizationId);
  if (replay) {
    classifyReplay(replay.request_digest, i.digest);
    return head;
  }
  assertAuthorisedLeaf(head, i.organizationId, WL_CODES.LEAVE_TERMINAL);
  const plan = planLeaveCancel({
    state: head.status ?? LeaveStatus.PENDING,
    decided_days: head.decided_days?.toFixed(2) ?? null,
  });
  const organizationId = await resolveAuthorisedLeaf(
    tx,
    head,
    i.organizationId,
    WL_CODES.LEAVE_TERMINAL,
  );
  if (plan.refund)
    await ledger.lock(
      tx,
      i.tenantId,
      organizationId,
      head.staff_id,
      head.leave_type,
    );
  const now = new Date();
  const moved = await tx.staff_leave_requests.updateMany({
    where: {
      ...where,
      OR: [{ organization_id: i.organizationId }, { organization_id: null }],
      version: head.version,
      status: head.status,
    },
    data: {
      status: plan.request_state,
      version: head.version + 1,
      updated_at: now,
    },
  });
  if (moved.count !== 1) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_TERMINAL,
      409,
      'This request was already changed or closed.',
      { current_version: head.version },
    );
  }
  const cancelled = await versionRowOf(
    tx,
    head,
    organizationId,
    i.requesterUserId,
  );
  await tx.leave_decisions.create({
    data: {
      tenant_id: i.tenantId,
      organization_id: organizationId,
      leave_request_id: head.id,
      leave_request_version_id: cancelled.id,
      staff_id: head.staff_id,
      decision: 'CANCELLED',
      approved_days: 0,
      requested_by_user_id: i.requesterUserId,
      decided_by: i.actorUserId,
      intent_id: i.intentId,
      request_digest: i.digest,
    },
  });
  await tx.leave_request_versions.create({
    data: {
      tenant_id: i.tenantId,
      organization_id: organizationId,
      leave_request_id: head.id,
      staff_id: head.staff_id,
      version: head.version + 1,
      state: plan.request_state,
      leave_type_ref: head.leave_type,
      start_date: head.start_date,
      end_date: head.end_date,
      requested_days: requestedDays(head),
      decided_days: head.decided_days,
      reason_category: head.reason_category,
      created_by: i.actorUserId,
      intent_id: i.intentId,
      request_digest: i.digest,
    },
  });
  if (plan.refund) {
    await ledger.post(tx, {
      tenantId: i.tenantId,
      organizationId,
      staffId: head.staff_id,
      leaveType: head.leave_type,
      entryType: 'REFUND',
      days: plan.refund.days,
      provenance: 'MANUAL',
      requestVersionId: cancelled.id,
      effectiveOn: i.today,
      intentId: i.intentId,
      createdBy: i.actorUserId,
    });
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: i.tenantId,
      user_id: i.actorUserId,
      action: 'leave.cancelled',
      resource_type: 'staff_leave_request',
      resource_id: head.id,
      changes: {
        refunded: plan.refund?.days ?? '0.00',
        version: head.version + 1,
        ...(i.fallbackFor ? { fallback_for: i.fallbackFor } : {}),
      },
      status: 'success',
    },
  });
  return tx.staff_leave_requests.findFirst({ where });
}

/**
 * After a failed transaction: a twin carrying the SAME intent may have
 * committed between our replay lookup and our write. In Postgres the loser
 * blocks on the head row's lock (the compare-and-swap UPDATE) until the winner
 * commits, re-checks (version, status) and matches nothing; the winner's
 * decision row is then committed and visible to a fresh read. That committed
 * intent is the answer (same digest) or a conflict (different digest), never
 * the stale-version/terminal error the lost race produced.
 */
export async function committedTwin(
  deps: LeaveDeps,
  tenantId: string,
  organizationId: string,
  requestId: string,
  intentId: string,
  digest: string,
) {
  const twin = await deps.prisma.leave_decisions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  assertSameLeaf(twin, organizationId);
  if (!twin) return null;
  classifyReplay(twin.request_digest, digest);
  // An intent committed against a different request is a reused intent, never
  // this request's answer, whatever its digest.
  if (twin.leave_request_id !== requestId) {
    throw new WorkLeaveException(
      WL_CODES.INTENT_CONFLICT,
      409,
      'This intent was already used for a different request.',
    );
  }
  return deps.prisma.staff_leave_requests.findFirst({
    where: {
      id: requestId,
      tenant_id: tenantId,
      OR: [{ organization_id: organizationId }, { organization_id: null }],
    },
  });
}

/** What a decision needs; LeaveDecisionDto satisfies it, the one-click routes omit most. */
export interface DecideRequest {
  decision: 'APPROVED' | 'PARTIAL' | 'REJECTED';
  approved_days?: string;
  reason?: string;
  expected_version?: number;
  intent_id: string;
}

/** One decision pipeline for decisions, approvals and rejections. */
export async function decideLeaveRequest(
  deps: LeaveDeps,
  id: string,
  tenantId: string,
  deciderUserId: string,
  dto: DecideRequest,
) {
  const head = await deps.prisma.staff_leave_requests.findFirst({
    where: { id, tenant_id: tenantId },
    select: {
      staff_id: true,
      organization_id: true,
      leave_type: true,
      start_date: true,
      designated_decider_user_id: true,
    },
  });
  if (!head) throw new NotFoundException('Leave request not found');
  const organizationId =
    head.organization_id ??
    (await deps.selfStaff.organizationOfStaff(head.staff_id, tenantId));
  // The decider must manage this leaf school: another school's manager is
  // told the request does not exist.
  await deps.selfStaff.assertScope(tenantId, deciderUserId, organizationId);
  const fallbackFor = await designatedFallback(
    deps,
    tenantId,
    deciderUserId,
    organizationId,
    head.designated_decider_user_id,
  );
  const requester = await deps.prisma.staff.findFirst({
    where: {
      id: head.staff_id,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      user_id: true,
      profile_id: true,
    },
  });
  if (!requester) throw new NotFoundException('Leave request not found');
  if (isSelf(requester, deciderUserId)) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_SELF_DECISION,
      403,
      'You cannot decide your own leave request.',
    );
  }
  const requesterUserId = requester.user_id;
  const policy = await deps.ledger.effectivePolicy(
    deps.prisma,
    tenantId,
    organizationId,
    head.start_date.toISOString().slice(0, 10),
  );
  const halfDaysAllowed =
    policy?.leaveTypes.find((t) => t.code === head.leave_type)
      ?.half_days_allowed ?? false;
  const digest = requestDigest({
    op: 'leave.decide',
    id,
    decision: dto.decision,
    approvedDays: dto.approved_days,
    reason: dto.reason,
    expectedVersion: dto.expected_version,
  });
  try {
    return await deps.prisma.$transaction((tx) =>
      decideLeaveRequestTx(tx, deps.ledger, {
        tenantId,
        organizationId,
        requestId: id,
        deciderUserId,
        requesterUserId,
        decision: dto.decision,
        approvedDays: dto.approved_days,
        reason: dto.reason,
        expectedVersion: dto.expected_version,
        halfDaysAllowed,
        fallbackFor,
        intentId: dto.intent_id,
        digest,
      }),
    );
  } catch (error) {
    const raced = await committedTwin(
      deps,
      tenantId,
      organizationId,
      id,
      dto.intent_id,
      digest,
    );
    if (raced) return raced;
    throw translateWorkLeaveError(error);
  }
}

/**
 * Owner or decider cancels; a debited request is refunded exactly once. A body
 * intent makes a lost-response retry return the committed cancellation.
 */
export async function cancelLeaveRequest(
  deps: LeaveDeps,
  id: string,
  tenantId: string,
  actorUserId: string,
  intentId: string,
) {
  const head = await deps.prisma.staff_leave_requests.findFirst({
    where: { id, tenant_id: tenantId },
    select: {
      staff_id: true,
      organization_id: true,
      designated_decider_user_id: true,
    },
  });
  if (!head) throw new NotFoundException('Leave request not found');
  const organizationId =
    head.organization_id ??
    (await deps.selfStaff.organizationOfStaff(head.staff_id, tenantId));
  const own = await deps.selfStaff.findSelfStaffId(actorUserId, tenantId);
  let fallbackFor: string | null = null;
  if (own !== head.staff_id) {
    await deps.selfStaff.assertScope(tenantId, actorUserId, organizationId);
    fallbackFor = await designatedFallback(
      deps,
      tenantId,
      actorUserId,
      organizationId,
      head.designated_decider_user_id,
    );
  }
  const requesterUserId = await deps.selfStaff.userIdOfStaff(
    head.staff_id,
    tenantId,
  );
  const today = await resolveTenantLocalDate(deps.prisma, tenantId);
  const digest = requestDigest({ op: 'leave.cancel', id });
  try {
    return await deps.prisma.$transaction((tx) =>
      cancelLeaveRequestTx(tx, deps.ledger, {
        tenantId,
        organizationId,
        requestId: id,
        actorUserId,
        requesterUserId,
        today,
        fallbackFor,
        intentId,
        digest,
      }),
    );
  } catch (error) {
    const raced = await committedTwin(
      deps,
      tenantId,
      organizationId,
      id,
      intentId,
      digest,
    );
    if (raced) return raced;
    throw translateWorkLeaveError(error);
  }
}
