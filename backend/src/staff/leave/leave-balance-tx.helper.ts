import { assertSameLeaf } from '../work-and-leave-leaf.helper';
import { readWorkLeaveSet } from '../work-and-leave-complete-read.helper';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  WL_CODES,
  balanceFromSum,
  classifyReplay,
  findLedgerMismatches,
  formatDays,
  fromDbDate,
  planEmergencyReconcile,
  planLedgerPost,
  planPolicyVersion,
  requestDigest,
  toDbDate,
  replayOnRace,
  uniqueViolationFields,
  type LedgerEntryType,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  EmergencyRecordDto,
  HR_ROLES,
  LeavePolicyDto,
  LedgerEntryDto,
  WorkLeaveException,
  translateWorkLeaveError,
} from '../dto/work-and-leave.dto';
import { createLeaveRequestTx } from './leave-request-create.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';

type Client = Prisma.TransactionClient;

/** Entries that add to what was granted; the rest are consumption and its refund. */
const CREDIT_ENTRIES: ReadonlySet<string> = new Set([
  'OPENING_LEGACY',
  'ACCRUAL',
  'ADJUSTMENT',
]);

/** What the leave pipelines need besides a transaction. */
export interface LeaveDeps {
  prisma: PrismaService;
  ledger: LeaveBalanceTxHelper;
  selfStaff: LeaveSelfStaffHelper;
}

export interface LedgerPost {
  tenantId: string;
  organizationId: string;
  staffId: string;
  leaveType: string;
  entryType: LedgerEntryType;
  /** Signed exact decimal days, e.g. "-1.00". */
  days: string;
  provenance: 'POLICY' | 'LEGACY' | 'MANUAL';
  policyVersionId?: string | null;
  requestVersionId?: string | null;
  reason?: string | null;
  effectiveOn: string;
  intentId: string;
  createdBy: string;
}

export interface LeaveTypeRule {
  code: string;
  label?: string;
  half_days_allowed?: boolean;
  evidence_category?: string;
  pay_effect?: string;
  notice_days?: number;
}

/**
 * LeaveBalanceTxHelper — the leave balance is the SUM of an append-only ledger
 * (feature 43). Writers are serialised per (tenant, leaf, staff, leave type) with a
 * transaction-scoped advisory lock whose key matches the database guard
 * trigger, so a decision and its ledger entry commit together and the balance
 * can never go negative under concurrent decisions. There is no stored
 * remaining-days column and no code default entitlement: a type with no ledger
 * entries has a zero balance until the school supplies a policy version.
 */
@Injectable()
export class LeaveBalanceTxHelper {
  lockKey(
    tenantId: string,
    organizationId: string,
    staffId: string,
    leaveType: string,
  ): string {
    // The database guard keys on uuid::text, which is always lowercase; a
    // caller-supplied id in another case must take the same lock.
    const id = (value: string) => value.toLowerCase();
    return `${id(tenantId)}:${id(organizationId)}:${id(staffId)}:${leaveType}`;
  }

  async lock(
    tx: Client,
    tenantId: string,
    organizationId: string,
    staffId: string,
    leaveType: string,
  ): Promise<void> {
    const key = this.lockKey(tenantId, organizationId, staffId, leaveType);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  /** Exact balance of one leave type: SUM of the ledger, two decimals. */
  async balance(
    client: Client,
    tenantId: string,
    organizationId: string,
    staffId: string,
    leaveType: string,
  ): Promise<{ hundredths: number; days: string }> {
    const total = await client.leave_balance_ledger.aggregate({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        staff_id: staffId,
        leave_type_ref: leaveType,
      },
      _sum: { days: true },
    });
    return balanceFromSum(total._sum.days?.toFixed(2) ?? null);
  }

  /**
   * Every leave type with entries: remaining (the exact SUM), credited (opening,
   * accrual and net adjustments), used (consumption net of refunds) and whether
   * a policy version supplied any of it. remaining = credited - used.
   */
  async balances(
    client: Client,
    tenantId: string,
    organizationId: string,
    staffId: string,
  ) {
    const rows = await client.leave_balance_ledger.groupBy({
      by: ['leave_type_ref', 'entry_type', 'provenance'],
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        staff_id: staffId,
      },
      _sum: { days: true },
      orderBy: { leave_type_ref: 'asc' },
    });
    const byType = new Map<
      string,
      { remaining: number; credited: number; used: number; policy: boolean }
    >();
    for (const row of rows) {
      const entry = byType.get(row.leave_type_ref) ?? {
        remaining: 0,
        credited: 0,
        used: 0,
        policy: false,
      };
      const sum = balanceFromSum(row._sum.days?.toFixed(2) ?? null).hundredths;
      entry.remaining += sum;
      if (CREDIT_ENTRIES.has(row.entry_type)) entry.credited += sum;
      else entry.used += -sum;
      if (row.provenance === 'POLICY') entry.policy = true;
      byType.set(row.leave_type_ref, entry);
    }
    return [...byType.entries()].map(([leaveType, e]) => ({
      leaveType,
      remaining: e.remaining,
      credited: e.credited,
      used: e.used,
      policyConfirmed: e.policy,
    }));
  }

  /**
   * Reconciliation read (FR-012, AC-001): the leave request versions whose
   * approved days are not matched by exactly that debit in the ledger. A
   * committed decision and its debit are one transaction, so this is empty
   * unless something wrote around the pipeline (direct SQL, a partial restore);
   * the caller turns a non-empty answer into the divergence signal.
   */
  async divergence(
    client: Client,
    tenantId: string,
    organizationId: string,
    staffId: string,
  ): Promise<string[]> {
    const decisions = await readWorkLeaveSet('leave decisions', 500, (take) =>
      client.leave_decisions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          staff_id: staffId,
          decision: { in: ['APPROVED', 'PARTIAL'] },
        },
        select: {
          id: true,
          leave_request_version_id: true,
          approved_days: true,
        },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    if (decisions.length === 0) return [];
    const debits = await readWorkLeaveSet('leave debits', 1000, (take) =>
      client.leave_balance_ledger.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          staff_id: staffId,
          entry_type: 'DEBIT',
        },
        select: {
          id: true,
          leave_request_version_id: true,
          entry_type: true,
          days: true,
        },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    return findLedgerMismatches(
      decisions.map((d) => ({
        leave_request_version_id: d.leave_request_version_id,
        approved_days: d.approved_days.toFixed(2),
      })),
      debits.map((e) => ({
        leave_request_version_id: e.leave_request_version_id,
        entry_type: e.entry_type,
        days: e.days.toFixed(2),
      })),
    );
  }

  /** Append one ledger entry (takes the same lock as the database guard). */
  async post(tx: Client, p: LedgerPost): Promise<void> {
    await this.lock(tx, p.tenantId, p.organizationId, p.staffId, p.leaveType);
    await tx.leave_balance_ledger.create({
      data: {
        tenant_id: p.tenantId,
        organization_id: p.organizationId,
        staff_id: p.staffId,
        leave_type_ref: p.leaveType,
        entry_type: p.entryType,
        days: p.days,
        provenance: p.provenance,
        policy_version_id: p.policyVersionId ?? null,
        leave_request_version_id: p.requestVersionId ?? null,
        reason: p.reason ?? null,
        effective_on: toDbDate(p.effectiveOn),
        intent_id: p.intentId,
        created_by: p.createdBy,
      },
    });
  }

  /** The employer policy in force on a school-local day, or null. */
  async effectivePolicy(
    client: Client,
    tenantId: string,
    organizationId: string,
    onDate: string,
  ): Promise<{
    id: string;
    version: number;
    leaveTypes: LeaveTypeRule[];
  } | null> {
    const day = toDbDate(onDate);
    const row = await client.leave_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        effective_from: { lte: day },
        OR: [{ effective_to: null }, { effective_to: { gte: day } }],
      },
      orderBy: { version: 'desc' },
    });
    if (!row) return null;
    const rules = row.rules as { leave_types?: LeaveTypeRule[] } | null;
    return {
      id: row.id,
      version: row.version,
      leaveTypes: rules?.leave_types ?? [],
    };
  }
}

// ── Employer policy, manual postings and the outage procedure ────────────────

/** Publish an employer policy version (compare-and-swap, no overlap). */
export async function publishLeavePolicy(
  deps: LeaveDeps,
  tenantId: string,
  actorUserId: string,
  dto: LeavePolicyDto,
) {
  const org = await deps.prisma.organizations.findFirst({
    where: { id: dto.organization_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!org) throw new NotFoundException('Organization not found');
  await deps.selfStaff.assertScope(
    tenantId,
    actorUserId,
    org.id,
    HR_ROLES,
    'Organization not found',
  );
  const digest = requestDigest({
    op: 'leave.policy',
    ...dto,
    intent_id: undefined,
  });
  const attempt = () =>
    deps.prisma.$transaction(async (tx) => {
      const prior = await tx.leave_policy_versions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      assertSameLeaf(prior, org.id);
      if (prior) {
        classifyReplay(prior.request_digest, digest);
        return { id: prior.id, version: prior.version, replayed: true };
      }
      const history = await readWorkLeaveSet(
        'leave policy history',
        100,
        (take) =>
          tx.leave_policy_versions.findMany({
            where: { tenant_id: tenantId, organization_id: org.id },
            orderBy: { version: 'desc' },
            take,
          }),
      );
      const plan = planPolicyVersion(
        history.map((h) => ({
          id: h.id,
          version: h.version,
          effective_from: fromDbDate(h.effective_from) as string,
          effective_to: fromDbDate(h.effective_to),
        })),
        {
          expected_version: dto.expected_version,
          effective_from: dto.effective_from,
        },
      );
      if (plan.close_prior) {
        const closed = await tx.leave_policy_versions.updateMany({
          where: {
            id: plan.close_prior.id,
            tenant_id: tenantId,
            organization_id: org.id,
            effective_to: null,
          },
          data: { effective_to: toDbDate(plan.close_prior.effective_to) },
        });
        if (closed.count !== 1) {
          throw new WorkLeaveException(
            WL_CODES.POLICY_STALE_BASE,
            409,
            'The leave policy changed after you opened it.',
          );
        }
      }
      const row = await tx.leave_policy_versions.create({
        data: {
          tenant_id: tenantId,
          organization_id: org.id,
          version: plan.version,
          effective_from: toDbDate(plan.effective_from),
          rules: {
            leave_types: dto.leave_types.map((rule) => ({ ...rule })),
          },
          authority_ref: dto.authority_ref,
          created_by: actorUserId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorUserId,
          action: 'leave.policy.published',
          resource_type: 'leave_policy_version',
          resource_id: row.id,
          changes: {
            version: row.version,
            leave_types: dto.leave_types.length,
          },
          status: 'success',
        },
      });
      return { id: row.id, version: row.version };
    });
  try {
    return await replayOnRace(attempt, async () => {
      const row = await deps.prisma.leave_policy_versions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      assertSameLeaf(row, org.id);
      if (row) classifyReplay(row.request_digest, digest);
      return row ? { id: row.id, version: row.version, replayed: true } : null;
    });
  } catch (error) {
    throw translateWorkLeaveError(error, {
      stale: [
        WL_CODES.POLICY_STALE_BASE,
        'The leave policy changed after you opened it.',
      ],
      overlap: [
        WL_CODES.POLICY_OVERLAP,
        'A new leave policy must start after the one in force.',
      ],
    });
  }
}

/** Post an accrual, adjustment or expiry for one employee and leave type. */
export async function postLeaveEntry(
  deps: LeaveDeps,
  tenantId: string,
  staffId: string,
  actorUserId: string,
  dto: LedgerEntryDto,
) {
  const staff = await deps.prisma.staff.findFirst({
    where: { id: staffId, tenant_id: tenantId, deleted_at: null },
    select: {
      id: true,
      organization_id: true,
      user_id: true,
      profile_id: true,
    },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  await deps.selfStaff.assertScope(
    tenantId,
    actorUserId,
    staff.organization_id,
    HR_ROLES,
    'Staff member not found',
  );
  // Separation of duties (O-16-2, O-43-1d): nobody posts an accrual, adjustment
  // or expiry to their own balance; a second principal does it.
  if (staff.user_id === actorUserId || staff.profile_id === actorUserId) {
    throw new WorkLeaveException(
      WL_CODES.LEDGER_SELF_POSTING,
      403,
      'Your own leave balance is changed by another principal.',
    );
  }
  // Prisma bypasses RLS: a caller-named policy version must belong to this
  // tenant AND this staff member's school, else it does not exist for them.
  if (dto.policy_version_id) {
    const named = await deps.prisma.leave_policy_versions.findFirst({
      where: {
        id: dto.policy_version_id,
        tenant_id: tenantId,
        organization_id: staff.organization_id,
      },
      select: { id: true },
    });
    if (!named) throw new NotFoundException('Leave policy version not found');
  }
  const policy = await deps.ledger.effectivePolicy(
    deps.prisma,
    tenantId,
    staff.organization_id,
    dto.effective_on,
  );
  const plan = planLedgerPost({
    entry_type: dto.entry_type,
    days: dto.days,
    policy_has_type:
      policy?.leaveTypes.some((t) => t.code === dto.leave_type) ?? false,
  });
  const post = () =>
    deps.prisma.$transaction(async (tx) => {
      await deps.ledger.post(tx, {
        tenantId,
        organizationId: staff.organization_id,
        staffId,
        leaveType: dto.leave_type,
        entryType: plan.entry_type,
        days: plan.days,
        provenance: plan.provenance,
        policyVersionId:
          plan.provenance === 'POLICY'
            ? (policy?.id ?? null)
            : (dto.policy_version_id ?? null),
        reason: dto.reason,
        effectiveOn: dto.effective_on,
        intentId: dto.intent_id,
        createdBy: actorUserId,
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorUserId,
          action: 'leave.ledger.posted',
          resource_type: 'staff',
          resource_id: staffId,
          changes: {
            entry_type: plan.entry_type,
            leave_type: dto.leave_type,
          },
          status: 'success',
        },
      });
      return {
        staff_id: staffId,
        leave_type: dto.leave_type,
        entry_type: plan.entry_type,
        days: plan.days,
      };
    });
  // The ledger stores no digest, so the committed entry itself is compared
  // with what this retry asks for: the same intent returns what was
  // committed, a changed retry is a conflict, never a faithful-looking echo.
  const replayOf = async () => {
    const committed = await deps.prisma.leave_balance_ledger.findFirst({
      // Tenant AND school (consistent with ADR-006 AC-008): an entry another school posted
      // before a transfer is not this school's replay; the read never sees it.
      where: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        staff_id: staffId,
        intent_id: dto.intent_id,
      },
    });
    if (!committed) return null;
    const same =
      committed.leave_type_ref === dto.leave_type &&
      committed.entry_type === plan.entry_type &&
      committed.days.toFixed(2) === plan.days &&
      fromDbDate(committed.effective_on) === dto.effective_on &&
      (committed.reason ?? null) === (dto.reason ?? null) &&
      // A POLICY accrual derives its version server-side (the named one is not
      // stored); a MANUAL entry stores exactly the reference it was given.
      (plan.provenance === 'POLICY' ||
        (committed.policy_version_id ?? null) ===
          (dto.policy_version_id ?? null));
    if (!same) {
      throw new WorkLeaveException(
        WL_CODES.INTENT_CONFLICT,
        409,
        'This intent was already used for a different request.',
      );
    }
    return {
      staff_id: staffId,
      leave_type: committed.leave_type_ref,
      entry_type: committed.entry_type,
      days: committed.days.toFixed(2),
      replayed: true,
    };
  };
  // Resolve a replay BEFORE debiting: the balance guard would otherwise refuse
  // a repeated negative posting (e.g. the expiry of the last day) first.
  const earlier = await replayOf();
  if (earlier) return earlier;
  try {
    return await post();
  } catch (error) {
    // A concurrent twin may commit between the check and the insert; the guard
    // can then reject us (check) or the unique index can (intent_id).
    const code = uniqueViolationFields(error).includes('intent_id');
    const raced = await replayOf();
    if (raced) return raced;
    if (code) throw translateWorkLeaveError(error);
    throw translateWorkLeaveError(error, {
      check: [
        WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
        'The entry would take the balance below zero.',
      ],
    });
  }
}

/** Paper record kept during an outage: minimum identity, reconciled once later. */
export async function recordEmergencyLeave(
  deps: LeaveDeps,
  tenantId: string,
  actorUserId: string,
  dto: EmergencyRecordDto,
) {
  const staff = await deps.prisma.staff.findFirst({
    where: { id: dto.staff_id, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  await deps.selfStaff.assertScope(
    tenantId,
    actorUserId,
    staff.organization_id,
    HR_ROLES,
    'Staff member not found',
  );
  const digest = requestDigest({
    op: 'leave.emergency',
    ...dto,
    intent_id: undefined,
  });
  const prior = await deps.prisma.manual_emergency_leave_records.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  assertSameLeaf(prior, staff.organization_id);
  if (prior) {
    classifyReplay(prior.request_digest, digest);
    return { id: prior.id, replayed: true };
  }
  const create = async () => {
    const row = await deps.prisma.manual_emergency_leave_records.create({
      data: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        leave_type_ref: dto.leave_type,
        start_date: toDbDate(dto.start_date),
        end_date: toDbDate(dto.end_date),
        paper_ref: dto.paper_ref,
        recorded_by: actorUserId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    return { id: row.id };
  };
  try {
    return await replayOnRace(create, async () => {
      const row = await deps.prisma.manual_emergency_leave_records.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      assertSameLeaf(row, staff.organization_id);
      if (row) classifyReplay(row.request_digest, digest);
      return row ? { id: row.id, replayed: true } : null;
    });
  } catch (error) {
    throw translateWorkLeaveError(error);
  }
}

/** Reconcile the paper record into ONE leave request; a second call returns it. */
export async function reconcileEmergencyLeave(
  deps: LeaveDeps,
  tenantId: string,
  recordId: string,
  actorUserId: string,
  intentId: string,
) {
  const record = await deps.prisma.manual_emergency_leave_records.findFirst({
    where: { id: recordId, tenant_id: tenantId },
  });
  if (!record) throw new NotFoundException('Emergency record not found');
  // The record belongs to the school that took it (consistent with ADR-006 AC-008): that
  // stored school is authorised, never the employee's current one, so a school
  // the employee later transferred to cannot reach it. Out of scope and
  // missing answer identically.
  const staff = await deps.prisma.staff.findFirst({
    where: { id: record.staff_id, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!staff) throw new NotFoundException('Emergency record not found');
  // A new request is written under the employee's CURRENT school (the database
  // leaf guard refuses any other). After a transfer the record cannot become a
  // request: it is answered like a missing one instead of failing in the write.
  if (staff.organization_id !== record.organization_id)
    throw new NotFoundException('Emergency record not found');
  await deps.selfStaff.assertScope(
    tenantId,
    actorUserId,
    record.organization_id,
    HR_ROLES,
    'Emergency record not found',
  );
  const plan = planEmergencyReconcile(record);
  if (!plan.create_request)
    return { request_id: plan.request_id, replayed: true };
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const days =
        Math.round(
          (record.end_date.getTime() - record.start_date.getTime()) /
            86_400_000,
        ) + 1;
      const head = await createLeaveRequestTx(tx, {
        tenantId,
        organizationId: record.organization_id,
        staffId: record.staff_id,
        createdBy: actorUserId,
        leaveType: record.leave_type_ref,
        startDate: fromDbDate(record.start_date) as string,
        endDate: fromDbDate(record.end_date) as string,
        requestedDays: formatDays(days * 100),
        totalDays: days,
        reason: `Reconciled from paper record ${record.paper_ref}`,
        intentId,
        digest: requestDigest({ op: 'leave.emergency.reconcile', recordId }),
      });
      const claimed = await tx.manual_emergency_leave_records.updateMany({
        where: {
          id: record.id,
          tenant_id: tenantId,
          organization_id: record.organization_id,
          reconciled_request_id: null,
        },
        data: {
          reconciled_request_id: head.id,
          reconciled_at: new Date(),
          reconciled_by: actorUserId,
        },
      });
      if (claimed.count !== 1) {
        throw new WorkLeaveException(
          WL_CODES.INTENT_CONFLICT,
          409,
          'The record was already reconciled.',
        );
      }
      return { request_id: head.id };
    });
  } catch (error) {
    const again = await deps.prisma.manual_emergency_leave_records.findFirst({
      where: {
        id: recordId,
        tenant_id: tenantId,
        organization_id: record.organization_id,
      },
      select: { reconciled_request_id: true },
    });
    if (again?.reconciled_request_id)
      return { request_id: again.reconciled_request_id, replayed: true };
    throw translateWorkLeaveError(error);
  }
}
