import { Prisma, tenant_restrictions } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import { bumpTenantAuthority } from './authority-generation-bump.helper';

export type TenantRestrictionRow = tenant_restrictions;

/**
 * Serialize lifecycle transitions of one tenant across instances: the tenant
 * row lock is held until the caller's transaction commits. A missing tenant is
 * a 404 (cross-tenant ids reveal nothing).
 */
export async function lockTenantRow(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.tenants WHERE id = ${tenantId}::uuid FOR UPDATE
  `);
  if (rows.length !== 1) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
}

/**
 * The recorded effective time is the requested one, or the server commit time
 * when the request names a past instant: a transition is never backdated.
 */
export function recordedEffectiveAt(requested: string, now: Date): Date {
  const at = new Date(requested);
  return at.getTime() < now.getTime() ? now : at;
}

/** Whether a restriction window covers `at` (scheduled ones change nothing yet). */
export function restrictionCovers(
  row: Pick<
    TenantRestrictionRow,
    'state' | 'effective_at' | 'lift_effective_at'
  >,
  at: Date,
): boolean {
  if (row.state === 'cancelled') return false;
  if (row.effective_at.getTime() > at.getTime()) return false;
  return (
    !row.lift_effective_at || at.getTime() < row.lift_effective_at.getTime()
  );
}

export async function readRestriction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  restrictionId: string,
): Promise<TenantRestrictionRow> {
  const row = await tx.tenant_restrictions.findFirst({
    where: { id: restrictionId, tenant_id: tenantId },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Restriction not found',
    );
  }
  return row;
}

/** Append-only transition fact plus the audit row, in the caller's transaction. */
export async function recordRestrictionTransition(
  tx: Prisma.TransactionClient,
  t: {
    tenantId: string;
    actorUserId: string;
    restrictionId: string;
    transition: 'restrict' | 'lift';
    effectiveAt: Date;
    reason: string;
    intentId: string;
    digest: string;
  },
): Promise<void> {
  await tx.tenant_restriction_events.create({
    data: {
      tenant_id: t.tenantId,
      restriction_id: t.restrictionId,
      transition: t.transition,
      effective_at: t.effectiveAt,
      reason: t.reason,
      actor_id: t.actorUserId,
      intent_id: t.intentId,
      request_digest: t.digest,
    },
  });
  await writeLifecycleAudit(tx, {
    tenantId: t.tenantId,
    actorUserId: t.actorUserId,
    action:
      t.transition === 'restrict' ? 'TENANT_RESTRICT' : 'TENANT_RESTRICT_LIFT',
    resourceType: 'tenant_restriction',
    resourceId: t.restrictionId,
    changes: { effective_at: t.effectiveAt.toISOString() },
  });
  if (t.transition === 'restrict') {
    // FR-003: a restriction narrows every principal; bump in the same tx.
    await bumpTenantAuthority(tx, {
      tenantId: t.tenantId,
      reason: 'TENANT_RESTRICTION',
      actorUserId: t.actorUserId,
    });
  }
}
