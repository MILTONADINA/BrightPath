import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { checkEffectiveAfter } from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  dateOnlyString,
  findSelfStaff,
  findStaffInScope,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type {
  WorkLeaveAccrualDto,
  WorkLeaveLeaveTypeDto,
  WorkLeavePublishLeavePolicyDto,
} from './dto/work-leave-leave.dto';

/**
 * FR-011: leave types, accruals, evidence and notice come only from the
 * school's signed policy version. There are no code defaults: with no policy
 * version, no leave type exists and every request refuses (O-43-1(a)).
 * FR-012 / SC-004: the balance is the SUM of the append-only ledger, read and
 * debited under a per-(staff, type) transaction advisory lock.
 */

export type PolicyLeaveType = WorkLeaveLeaveTypeDto;

type Db = Pick<Prisma.TransactionClient, 'leave_policy_versions'>;

/** The policy version effective on `day` for one leaf school, or null. */
export async function effectivePolicy(
  db: Db,
  tenantId: string,
  organizationId: string,
  day: string,
) {
  return db.leave_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      effective_from: { lte: toDateOnly(day) },
    },
    orderBy: { effective_from: 'desc' },
  });
}

export function policyType(
  policy: { leave_types: Prisma.JsonValue } | null,
  code: string,
): PolicyLeaveType | null {
  if (!policy || !Array.isArray(policy.leave_types)) return null;
  const hit = (policy.leave_types as unknown as PolicyLeaveType[]).find(
    (t) => t.code === code,
  );
  return hit ?? null;
}

export async function publishLeavePolicy(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeavePublishLeavePolicyDto,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_POLICY_PUBLISH);
  assertRecordInScope(scope, body.organization_id);
  const digest = requestDigest(body);
  const prior = await deps.prisma.leave_policy_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return prior;
  }
  const codes = body.leave_types.map((t) => t.code);
  if (new Set(codes).size !== codes.length) {
    return refuse(
      deps,
      actor,
      'leave.policy',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const latest = await deps.prisma.leave_policy_versions.findFirst({
    where: { tenant_id: actor.tenantId, organization_id: body.organization_id },
    orderBy: { version: 'desc' },
    select: { version: true, effective_from: true },
  });
  if (
    !checkEffectiveAfter(
      latest ? dateOnlyString(latest.effective_from) : null,
      body.effective_from,
    ).ok
  ) {
    return refuse(
      deps,
      actor,
      'leave.policy',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.leave_policy_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: body.organization_id,
        version: (latest?.version ?? 0) + 1,
        effective_from: toDateOnly(body.effective_from),
        leave_types: body.leave_types as unknown as Prisma.InputJsonValue,
        source_ref: body.source_ref,
        published_by: actor.actorUserId,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'leave.policy.published',
        resourceId: row.id,
        schoolId: body.organization_id,
      },
      { tx },
    );
    return row;
  });
}

/** Serialize balance-changing writes for one (tenant, staff, type). */
export async function lockBalance(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
  typeCode: string,
) {
  const key = `${tenantId}:${staffId}:${typeCode}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

export async function sumBalance(
  tx: Pick<Prisma.TransactionClient, 'leave_balance_ledger'>,
  tenantId: string,
  organizationId: string,
  staffId: string,
  typeCode: string,
): Promise<Prisma.Decimal> {
  const agg = await tx.leave_balance_ledger.aggregate({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      staff_id: staffId,
      leave_type_code: typeCode,
    },
    _sum: { days: true },
  });
  return agg._sum.days ?? new Prisma.Decimal(0);
}

export async function recordAccrual(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveAccrualDto,
) {
  const scope = await requireGrant(deps, actor, CAP.LEAVE_POLICY_PUBLISH);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const prior = await deps.prisma.leave_balance_ledger.findFirst({
    where: {
      tenant_id: actor.tenantId,
      staff_id: staff.id,
      intent_id: body.intent_id,
    },
  });
  if (prior) return prior;
  const today = await resolveTenantLocalDate(deps.prisma, actor.tenantId);
  const policy = await effectivePolicy(
    deps.prisma,
    actor.tenantId,
    staff.organization_id,
    today,
  );
  const type = policyType(policy, body.leave_type_code);
  if (!policy || !type)
    return refuse(
      deps,
      actor,
      'leave.accrual',
      ErrorCode.WORK_LEAVE_POLICY_NOT_CONFIGURED,
    );
  const days = new Prisma.Decimal(body.days);
  if (days.lte(0) || days.gt(type.accrual_days)) {
    return refuse(
      deps,
      actor,
      'leave.accrual',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    await lockBalance(tx, actor.tenantId, staff.id, type.code);
    const row = await tx.leave_balance_ledger.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        leave_type_code: type.code,
        policy_version_id: policy.id,
        entry_type: 'ACCRUAL',
        days,
        intent_id: body.intent_id,
        created_by: actor.actorUserId,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'leave.balance.accrued',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}

/** Exact balance per type from the ledger (self, or LEAVE_READ in scope). */
export async function readLedgerBalance(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  staffId: string,
) {
  const self = await findSelfStaff(deps.prisma, actor).catch(() => null);
  const staff =
    self && self.id === staffId
      ? self
      : await findStaffInScope(
          deps.prisma,
          actor.tenantId,
          staffId,
          await requireGrant(deps, actor, CAP.LEAVE_READ),
        );
  const groups = await deps.prisma.leave_balance_ledger.groupBy({
    by: ['leave_type_code', 'entry_type'],
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
    _sum: { days: true },
    orderBy: [{ leave_type_code: 'asc' }, { entry_type: 'asc' }],
    take: 100,
  });
  return { staff_id: staff.id, balances: foldBalances(groups) };
}

/**
 * One exact SUM per leave type. A type carrying a LEGACY_OPENING entry is
 * flagged `confirmed_by_policy: false` (O-43-1(a)): a migrated legacy balance
 * is never presented as a policy entitlement.
 */
export function foldBalances(
  groups: Array<{
    leave_type_code: string;
    entry_type: string;
    _sum: { days: Prisma.Decimal | null };
  }>,
) {
  const byType = new Map<string, { days: Prisma.Decimal; legacy: boolean }>();
  for (const g of groups) {
    const cur = byType.get(g.leave_type_code) ?? {
      days: new Prisma.Decimal(0),
      legacy: false,
    };
    cur.days = cur.days.plus(g._sum.days ?? new Prisma.Decimal(0));
    cur.legacy = cur.legacy || g.entry_type === 'LEGACY_OPENING';
    byType.set(g.leave_type_code, cur);
  }
  return [...byType.entries()].map(([code, v]) => ({
    leave_type_code: code,
    days: v.days.toFixed(2),
    confirmed_by_policy: !v.legacy,
  }));
}
