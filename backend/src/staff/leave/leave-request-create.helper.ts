import { assertSameLeaf } from '../work-and-leave-leaf.helper';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  WL_CODES,
  classifyReplay,
  formatDays,
  parseDays,
  requestDigest,
  toDbDate,
  replayOnRace,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  WorkLeaveException,
  translateWorkLeaveError,
} from '../dto/work-and-leave.dto';
import { type LeaveDeps } from './leave-balance-tx.helper';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveStatus } from './dto/create-leave-request.dto';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The written calendar date (YYYY-MM-DD) of an ISO date or timestamp. */
const day = (iso: string): string => iso.slice(0, 10);

/**
 * deriveLeaveDays — server-authoritative leave-day count for a [start, end]
 * span (R92). The client-supplied `total_days` is untrusted: it is decoupled
 * from the dates, so a request could carry total_days=1 for a 30-day window to
 * dodge the balance check (and persist a fraudulent count). This rejects an
 * inverted window (end < start) and returns the INCLUSIVE calendar-day count of
 * the span — both bounds count as a day off — which the caller uses for the
 * balance check AND the persisted row.
 */
export function deriveLeaveDays(start: string, end: string): number {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw new BadRequestException('Invalid leave dates');
  }
  // Leave is a calendar-date span: the WRITTEN date (what `day` stores and
  // digests) is the one count basis, so an offset timestamp cannot count a
  // different number of days than the dates persisted.
  const startDay = Date.parse(`${day(start)}T00:00:00Z`);
  const endDay = Date.parse(`${day(end)}T00:00:00Z`);
  if (Number.isNaN(startDay) || Number.isNaN(endDay)) {
    throw new BadRequestException('Invalid leave dates');
  }
  if (endDay < startDay) {
    throw new BadRequestException(
      'Leave end date must not be before start date',
    );
  }
  return Math.round((endDay - startDay) / MS_PER_DAY) + 1;
}

/** Everything a new leave request needs, already validated and server-derived. */
export interface NewLeaveRequest {
  tenantId: string;
  organizationId: string;
  staffId: string;
  /** Auth user id of the requester (the actor of the audit fact). */
  createdBy: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  /** Exact decimal days, e.g. "3.00". */
  requestedDays: string;
  totalDays: number;
  reason: string;
  reasonCategory?: string | null;
  evidence?: { category: string; reference: string } | null;
  designatedDeciderUserId?: string | null;
  intentId: string;
  digest: string;
}

/**
 * Explicit, allowlisted column map for staff_leave_requests (R35-02): no raw
 * spread, so no future DTO-only field can reach the writer. Dates are written
 * as calendar-day Dates (Prisma rejects a bare YYYY-MM-DD string for @db.Date).
 */
export function buildLeaveRequestCreateData(
  n: NewLeaveRequest,
): Prisma.staff_leave_requestsUncheckedCreateInput {
  return {
    tenant_id: n.tenantId,
    organization_id: n.organizationId,
    staff_id: n.staffId,
    leave_type: n.leaveType,
    start_date: toDbDate(n.startDate),
    end_date: toDbDate(n.endDate),
    total_days: n.totalDays,
    requested_days: n.requestedDays,
    reason: n.reason,
    reason_category: n.reasonCategory ?? null,
    designated_decider_user_id: n.designatedDeciderUserId ?? null,
    status: LeaveStatus.PENDING,
    version: 1,
    intent_id: n.intentId,
    request_digest: n.digest,
    updated_at: new Date(),
  };
}

/**
 * Create the request head, its version-1 snapshot, the restricted evidence row
 * (category plus a typed reference, never a URL) and the audit fact in the
 * caller's transaction, so a request is never half-written.
 */
export async function createLeaveRequestTx(
  tx: Prisma.TransactionClient,
  n: NewLeaveRequest,
) {
  const head = await tx.staff_leave_requests.create({
    data: buildLeaveRequestCreateData(n),
  });
  await tx.leave_request_versions.create({
    data: {
      tenant_id: n.tenantId,
      organization_id: n.organizationId,
      leave_request_id: head.id,
      staff_id: n.staffId,
      version: 1,
      state: LeaveStatus.PENDING,
      leave_type_ref: n.leaveType,
      start_date: toDbDate(n.startDate),
      end_date: toDbDate(n.endDate),
      requested_days: n.requestedDays,
      reason_category: n.reasonCategory ?? null,
      created_by: n.createdBy,
      intent_id: n.intentId,
      request_digest: n.digest,
    },
  });
  if (n.evidence) {
    await tx.leave_evidence.create({
      data: {
        tenant_id: n.tenantId,
        organization_id: n.organizationId,
        leave_request_id: head.id,
        staff_id: n.staffId,
        category: n.evidence.category,
        evidence_ref: n.evidence.reference,
        recorded_by: n.createdBy,
      },
    });
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: n.tenantId,
      user_id: n.createdBy,
      action: 'leave.requested',
      resource_type: 'staff_leave_request',
      resource_id: head.id,
      changes: {
        staff_id: n.staffId,
        leave_type: n.leaveType,
        evidence_category: n.evidence?.category ?? null,
      },
      status: 'success',
    },
  });
  return head;
}

/**
 * File a leave request for the caller: derived days, the employer policy in
 * force, an exact balance check, durable replay by intent (legacy: the open
 * request for the same span), then head + version + evidence in one transaction.
 */
export async function createLeaveRequest(
  deps: LeaveDeps,
  createDto: CreateLeaveRequestDto,
  callerUserId: string,
) {
  const { tenant_id: tenantId, staff_id: staffId } = createDto;
  // R6-22: the target staff must be the caller (self) in-tenant.
  const staff = await deps.selfStaff.assertSelf(
    staffId,
    tenantId,
    callerUserId,
  );
  // R92: total days are derived from the dates, never from the client.
  const totalDays = deriveLeaveDays(createDto.start_date, createDto.end_date);
  const policy = await deps.ledger.effectivePolicy(
    deps.prisma,
    tenantId,
    staff.organization_id,
    day(createDto.start_date),
  );
  const rule = policy?.leaveTypes.find((t) => t.code === createDto.leave_type);
  if (policy && !rule) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_TYPE_UNKNOWN,
      422,
      'That leave type is not in the school leave policy.',
    );
  }
  let requested = formatDays(totalDays * 100);
  if (createDto.requested_days !== undefined) {
    const part = parseDays(createDto.requested_days);
    if (
      part <= 0 ||
      part > totalDays * 100 ||
      (part % 100 !== 0 && !rule?.half_days_allowed)
    ) {
      throw new WorkLeaveException(
        WL_CODES.LEAVE_DAYS_INVALID,
        422,
        'The requested days do not fit the dates or the policy.',
      );
    }
    requested = formatDays(part);
  }
  // Every client-supplied field that defines the request is bound to the
  // intent: a changed retry under the same intent is a conflict, never a
  // silent return of the original.
  const intentId = createDto.intent_id;
  const digest = requestDigest({
    op: 'leave.request',
    staffId,
    type: createDto.leave_type,
    start: day(createDto.start_date),
    end: day(createDto.end_date),
    requested,
    reason: createDto.reason,
    category: createDto.reason_category,
    evidence: createDto.evidence,
    designated: createDto.designated_decider_user_id ?? null,
  });
  // A retry returns the committed request BEFORE the balance is re-judged: the
  // balance may have moved since, and the original answer must not turn into a
  // refusal.
  const prior = await deps.prisma.staff_leave_requests.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  assertSameLeaf(prior, staff.organization_id);
  if (prior) {
    classifyReplay(prior.request_digest, digest);
    return prior;
  }
  const balance = await deps.ledger.balance(
    deps.prisma,
    tenantId,
    staff.organization_id,
    staffId,
    createDto.leave_type,
  );
  if (balance.hundredths < parseDays(requested)) {
    throw new WorkLeaveException(
      WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
      409,
      'There is not enough leave left for this request.',
      { balance_days: balance.days, requested_days: requested },
    );
  }
  if (createDto.designated_decider_user_id) {
    await deps.selfStaff.assertScope(
      tenantId,
      createDto.designated_decider_user_id,
      staff.organization_id,
    );
  }
  const attempt = () =>
    deps.prisma.$transaction((tx) =>
      createLeaveRequestTx(tx, {
        tenantId,
        organizationId: staff.organization_id,
        staffId,
        createdBy: callerUserId,
        leaveType: createDto.leave_type,
        startDate: day(createDto.start_date),
        endDate: day(createDto.end_date),
        requestedDays: requested,
        totalDays,
        reason: createDto.reason,
        reasonCategory: createDto.reason_category,
        evidence: createDto.evidence
          ? {
              category: createDto.evidence.category,
              reference: createDto.evidence.reference,
            }
          : null,
        designatedDeciderUserId: createDto.designated_decider_user_id,
        intentId,
        digest,
      }),
    );
  try {
    // A concurrent request may have committed this intent between our replay
    // lookup and our insert and may have won on any unique constraint: return
    // what it committed, or refuse a changed retry.
    return await replayOnRace(attempt, async () => {
      const committed = await deps.prisma.staff_leave_requests.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
      });
      assertSameLeaf(committed, staff.organization_id);
      if (committed) classifyReplay(committed.request_digest, digest);
      return committed;
    });
  } catch (error) {
    throw translateWorkLeaveError(error);
  }
}
