import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaStatus } from './entitlements.service';
import {
  canonicalQuotaKey,
  isSeatQuotaKey,
  QuotaCounterKey,
} from './quota-counter-key';

/**
 * Quota-limit resolution for EntitlementsQuotaService (extracted to honour the
 * service god-file cap).
 *
 * The `check_quota_available` RPC is defined NOWHERE in supabase/migrations, so
 * on a migrations-built database EVERY quota check lands in this Prisma
 * fallback. The fallback used to hardcode a 100-student "starter" limit for
 * every tenant regardless of plan: a 5,000-student enterprise tenant was told
 * "limit reached" at 100, and a 50-student plan was allowed up to 100. The
 * tenant's REAL configured cap is `tenants.max_students` (schema.prisma:
 * `max_students Int? @default(100)` on `model tenants`, also surfaced as the
 * tenant "limits" by organization-config-write.service.ts), so resolve against
 * that instead.
 *
 * Fail-open/fail-closed policy (mirrors entitlements-failclosed.helper.ts's
 * "resolve, never invent" but for a LIMIT rather than a grant):
 *  - counter with no per-tenant limit column (anything but students_count):
 *    absent configuration → fail OPEN (unlimited). Inventing a cap would
 *    over-block tenants that never configured one.
 *  - tenants.max_students explicitly NULL (or tenant row unresolvable):
 *    no cap configured → fail OPEN (unlimited).
 *  - tenants.max_students set (the DB default is 100, identical to the old
 *    hardcoded value, so existing tenants see the same number as before):
 *    fail CLOSED against that real limit.
 *  - tenant lookup ERROR: keep the legacy 100 default — the pre-fix behaviour —
 *    so a DB blip can never widen the cap (and never blocks harder than the
 *    code always has).
 */
const LEGACY_DEFAULT_STUDENT_LIMIT = 100;
const LEGACY_DEFAULT_STAFF_LIMIT = 20;

export async function resolveQuotaFallback(
  prisma: PrismaService,
  tenantId: string,
  counterKey: string,
  increment: number,
  logger: Logger,
): Promise<QuotaStatus> {
  counterKey = canonicalQuotaKey(counterKey);
  if (!isSeatQuotaKey(counterKey)) {
    // No per-tenant limit exists for this counter — nothing real to enforce.
    return { allowed: true, unlimited: true, current: 0 };
  }

  // String comparison against the enum's VALUE: counterKey is a plain string
  // (canonicalQuotaKey returns string), so `=== QuotaCounterKey.X` is an unsafe
  // enum comparison with no shared enum type.
  const students = counterKey === String(QuotaCounterKey.MAX_STUDENTS);
  let limit: number | null;
  try {
    const tenant = await prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { max_students: true, max_staff: true },
    });
    limit = students
      ? (tenant?.max_students ?? null)
      : (tenant?.max_staff ?? null);
  } catch (error) {
    const fallback = students
      ? LEGACY_DEFAULT_STUDENT_LIMIT
      : LEGACY_DEFAULT_STAFF_LIMIT;
    logger.warn(
      `Quota fallback could not read tenant seat cap for ${tenantId} ` +
        `(${(error as Error)?.message ?? String(error)}); using legacy default ${fallback}`,
    );
    limit = fallback;
  }

  if (limit === null) {
    // No cap configured for this tenant → fail OPEN.
    return { allowed: true, unlimited: true };
  }

  const current = students
    ? await prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      })
    : await prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      });
  const available = Math.max(0, limit - current);
  const exceeded = current + increment > limit;
  return {
    allowed: !exceeded,
    unlimited: false,
    limit,
    current,
    available,
    percentUsed:
      limit > 0 ? Math.round((current / limit) * 100) : current > 0 ? 100 : 0,
    reason: exceeded
      ? students
        ? 'Student limit reached'
        : 'Staff limit reached'
      : undefined,
  };
}

/** Persist a denial in the applied audit_logs table, best-effort by design. */
interface EntitlementDenialRow {
  tenant_id: string;
  user_id: string | null;
  feature_key: string;
  denial_reason: string;
  requested_action?: string;
  metadata?: Record<string, unknown>;
}

export async function insertEntitlementDenial(
  prisma: Pick<PrismaService, 'audit_logs'>,
  logger: Logger,
  row: EntitlementDenialRow,
): Promise<void> {
  try {
    await prisma.audit_logs.create({
      data: {
        tenant_id: row.tenant_id,
        user_id: row.user_id,
        action: 'entitlement_denied',
        resource_type: 'entitlement',
        resource_id: null,
        status: 'denied',
        changes: {
          feature_key: row.feature_key,
          denial_reason: row.denial_reason,
          requested_action: row.requested_action ?? null,
          metadata: row.metadata ?? {},
        } as Prisma.InputJsonObject,
      },
    });
  } catch {
    logger.warn(`Entitlement denial audit failed for tenant ${row.tenant_id}`);
  }
}

/**
 * Turn a denied QuotaStatus into the canonical 403 DomainException
 * (QUOTA.STUDENTS_LIMIT / QUOTA.EXCEEDED both map to 403 in ERROR_STATUS_MAP).
 * No-op when the status is allowed.
 */
export function assertQuotaAllowed(
  counterKey: string,
  status: QuotaStatus,
): void {
  if (status.allowed) return;
  const canonical = canonicalQuotaKey(counterKey);
  const code =
    canonical === String(QuotaCounterKey.MAX_STUDENTS)
      ? ErrorCode.QUOTA_STUDENTS_LIMIT
      : canonical === String(QuotaCounterKey.MAX_STAFF)
        ? ErrorCode.QUOTA_STAFF_LIMIT
        : ErrorCode.QUOTA_EXCEEDED;
  throw new DomainException(code, status.reason ?? 'Plan quota exceeded', {
    counterKey,
    limit: status.limit ?? null,
    current: status.current ?? null,
  });
}
