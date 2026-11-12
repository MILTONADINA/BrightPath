import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { COUNSELING_AUDIT_PURPOSE } from './counseling-audit-fact.helper';
import {
  holdAudit,
  holdNotFound,
  holdStateChanged,
  legalHoldActive,
} from './counseling-safeguarding.helper';

/** The tables the expiry path may touch: the hold partition only. */
export type HoldExpiryDb = Pick<
  Prisma.TransactionClient,
  'counseling_safeguarding_holds'
>;

/** One hold, addressed by its full tenant, school and case scope. */
export interface HoldExpiryScope {
  tenantId: string;
  organizationId: string;
  caseId: string;
  holdId: string;
}

/**
 * An approved retention value from a published counseling policy version of the
 * same tenant and school. No such value exists today: counseling_policy_versions
 * has no retention field (PR-NOTES open question 4), so nothing constructs one.
 */
export interface ApprovedHoldRetention {
  tenantId: string;
  organizationId: string;
  policyVersionId: string;
}

export type HoldExpiryResult =
  | {
      enabled: false;
      code: ErrorCode.COUNSELING_POLICY_ABSENT;
      expired: false;
      state: string;
    }
  | { enabled: true; code: null; expired: boolean; state: string };

/**
 * The approved retention for a school (FR-005). Retention periods are
 * jurisdiction policy owned by counsel and the school; this feature refuses to
 * invent them. No published policy version supplies one, so the answer is
 * always null and the expiry path stays disabled (deny by default).
 */
export function resolveHoldRetention(): ApprovedHoldRetention | null {
  return null;
}

function retentionApplies(
  retention: ApprovedHoldRetention | null,
  scope: HoldExpiryScope,
): retention is ApprovedHoldRetention {
  return (
    retention !== null &&
    retention.tenantId === scope.tenantId &&
    retention.organizationId === scope.organizationId
  );
}

/**
 * Expires one safeguarding hold when its approved expiry has passed (FR-005).
 * - A hold outside the scope is the existence-hiding 404.
 * - An active legal hold refuses with COUNSELING.LEGAL_HOLD.ACTIVE, always.
 * - Without an approved retention for this tenant and school the call is a
 *   no-op that reports `enabled: false` and COUNSELING.POLICY.ABSENT.
 * - A hold whose expires_at is null or in the future is not expired.
 * Expiry marks the hold EXPIRED; it never deletes or reveals the evidence. The
 * state change and its audit fact commit in one transaction. There is no route
 * and no schedule: the caller is an internal job that the owner has yet to
 * specify.
 */
export function expireSafeguardingHold(
  deps: { prisma: PrismaService; audit: AuditService },
  scope: HoldExpiryScope,
  retention: ApprovedHoldRetention | null,
  now: Date = new Date(),
): Promise<HoldExpiryResult> {
  return deps.prisma.$transaction(async (tx) => {
    const holds: HoldExpiryDb = tx;
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      case_id: scope.caseId,
      id: scope.holdId,
    };
    const row = await holds.counseling_safeguarding_holds.findFirst({
      where,
      select: { state: true, legal_hold: true, expires_at: true },
    });
    if (!row) throw holdNotFound();
    if (row.state === 'ACTIVE' && row.legal_hold) throw legalHoldActive();
    if (!retentionApplies(retention, scope)) {
      return {
        enabled: false,
        code: ErrorCode.COUNSELING_POLICY_ABSENT,
        expired: false,
        state: row.state,
      };
    }
    if (row.state !== 'ACTIVE') {
      return {
        enabled: true,
        code: null,
        expired: row.state === 'EXPIRED',
        state: row.state,
      };
    }
    if (!row.expires_at || row.expires_at.getTime() > now.getTime()) {
      return { enabled: true, code: null, expired: false, state: row.state };
    }
    const updated = await holds.counseling_safeguarding_holds.updateMany({
      where: {
        ...where,
        state: 'ACTIVE',
        legal_hold: false,
        expires_at: { lte: now },
      },
      data: { state: 'EXPIRED' },
    });
    if (updated.count !== 1) throw holdStateChanged();
    await deps.audit.logAwait(
      holdAudit(
        scope.tenantId,
        null,
        'UPDATE',
        'hold.expired',
        COUNSELING_AUDIT_PURPOSE.HOLD_EXPIRY,
      ),
      { tx },
    );
    return { enabled: true, code: null, expired: true, state: 'EXPIRED' };
  });
}

/**
 * The internal entry point: expires one hold under the approved retention of its
 * school, which today is always absent, so the result is the disabled no-op
 * (COUNSELING.POLICY.ABSENT) unless a legal hold refuses first.
 */
export function expireHoldUnderPolicy(
  prisma: PrismaService,
  audit: AuditService,
  scope: HoldExpiryScope,
): Promise<HoldExpiryResult> {
  return expireSafeguardingHold(
    { prisma, audit },
    scope,
    resolveHoldRetention(),
  );
}
