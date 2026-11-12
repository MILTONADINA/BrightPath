import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Tenant statuses the platform treats as "not live" when it derives
 * `tenants.is_active` from a status write (platform-tenants.service.ts). Kept
 * unchanged for that caller; authentication no longer reads this list
 * directly (see the two lists below).
 */
export const INACTIVE_TENANT_STATUSES = [
  'decommissioned',
  'suspended',
  'cancelled',
  'terminated',
];

/**
 * Feature 36 FR-023 / FR-010: tenant lifecycle states that still AUTHENTICATE.
 * The principal carries the state and LifecycleBoundaryGuard then denies every
 * dependent operation, allowing only a retained path (security, rights,
 * billing dispute, export, reconciliation, recovery, safety) that the
 * retained-path policy AND a separate grant authorize. Before this change the
 * strategy refused every request for these tenants, so no retained path could
 * ever be reached.
 */
export const RETAINED_LIFECYCLE_TENANT_STATUSES = ['restricted', 'suspended'] as const;
export type RetainedLifecycleTenantStatus =
  (typeof RETAINED_LIFECYCLE_TENANT_STATUSES)[number];

/**
 * States that still refuse authentication outright (fail closed). Cancelled and
 * terminated stay here until the cancellation policy decides which retained
 * access a cancelled tenant keeps (LB-08-RETENTION / O-36 open question): a
 * cancelled SERVICE is modelled by `tenant_cancellations` and handled by the
 * boundary guard, not by this flag.
 */
export const FAIL_CLOSED_TENANT_STATUSES = ['decommissioned', 'cancelled', 'terminated'];

/** Lifecycle state attached to an authenticated tenant principal. */
export type TenantLifecycleState = 'active' | RetainedLifecycleTenantStatus;

export interface TenantLifecycleAccess {
  tenantId: string;
  lifecycle: TenantLifecycleState;
}

function isRetainedLifecycleStatus(status: string): status is RetainedLifecycleTenantStatus {
  return (RETAINED_LIFECYCLE_TENANT_STATUSES as readonly string[]).includes(status);
}

/**
 * Decide whether a user of this tenant may authenticate, and in which
 * lifecycle state.
 *
 * DELETE /platform/tenants/:id used to call prisma.tenants.delete(). That was
 * catastrophic (325 tables cascade from tenants(id)), so it became a
 * reversible flip of `status`/`is_active`, which nothing read; this function is
 * what makes that flip revoke access.
 *
 * - No tenant id (platform admin): undefined, unaffected.
 * - Missing row, decommissioned/cancelled/terminated: refused (fail closed).
 * - restricted / suspended: authenticated WITH the lifecycle state. The
 *   platform writes is_active=false alongside 'suspended', so the status wins
 *   over the flag for these two states only.
 * - Any other status with is_active=false: refused (fail closed).
 * - Otherwise: active.
 *
 * Never cached: every call is one indexed primary-key read, so a lifecycle
 * change committed on another instance is visible on the next request.
 */
export async function assertTenantActive(
  prisma: Pick<PrismaService, 'tenants'>,
  tenantId: string | null | undefined,
): Promise<TenantLifecycleAccess | undefined> {
  if (!tenantId) return undefined;

  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { status: true, is_active: true },
  });
  if (!tenant) throw notLive();

  const status = String(tenant.status ?? '').toLowerCase();
  if (FAIL_CLOSED_TENANT_STATUSES.includes(status)) throw notLive();
  if (isRetainedLifecycleStatus(status)) return { tenantId, lifecycle: status };
  if (tenant.is_active === false) throw notLive();
  return { tenantId, lifecycle: 'active' };
}

function notLive(): UnauthorizedException {
  return new UnauthorizedException(
    'This organisation is no longer active. Please contact support.',
  );
}
