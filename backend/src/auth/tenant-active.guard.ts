import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isTenantRestrictedAt } from './tenant-restriction-state';

/** Tenant lifecycle states that must not authenticate. */
export const INACTIVE_TENANT_STATUSES = [
  'decommissioned',
  'suspended',
  'cancelled',
  'terminated',
];

/**
 * Refuse authentication for a user whose tenant is no longer live.
 *
 * feature-36 FR-023: a RESTRICTED tenant still authenticates. Restriction stops
 * only the dependent operations at the request boundary (TenantRestrictionGuard),
 * so the retained security, rights and recovery paths stay reachable. An
 * impersonated effective tenant is the exception: it is refused by
 * assertTenantNotRestricted below.
 *
 * DELETE /platform/tenants/:id used to call prisma.tenants.delete(). That was
 * catastrophic — 325 tables cascade from tenants(id) — so it became a
 * reversible flip of `status`/`is_active`. But the comment justifying that
 * change claimed those columns are "what the rest of the platform already reads
 * to decide whether a tenant is live", and they were not: nothing in the
 * codebase branched on either. So terminating a school answered 200 while every
 * staff, parent and student account in it kept authenticating and reading and
 * writing all of its data indefinitely.
 *
 * The hard delete at least revoked access as a side effect, via
 * profiles_tenant_id_fkey ON DELETE CASCADE. Replacing it with an unenforced
 * flag removed that side effect and put nothing in its place. This is the
 * "nothing in its place".
 *
 * Fails CLOSED: a tenant_id that resolves to no row is refused rather than
 * waved through. Platform admins carry a null tenant_id and are unaffected.
 */
export async function assertTenantActive(
  prisma: Pick<PrismaService, 'tenants' | 'tenant_restriction_transitions'>,
  tenantId: string | null | undefined,
): Promise<void> {
  if (!tenantId) return;

  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { status: true, is_active: true },
  });

  const inactive =
    !tenant ||
    tenant.is_active === false ||
    INACTIVE_TENANT_STATUSES.includes(
      String(tenant.status ?? '').toLowerCase(),
    );

  if (inactive) {
    throw new UnauthorizedException(
      'This organisation is no longer active. Please contact support.',
    );
  }
}

/**
 * feature-36 FR-023 (BP-TENANT-RESTRICT-001): refuse an effective tenant whose
 * operator restriction is in force at `now`. Used for impersonated sessions,
 * where the actor's own tenant is null and the boundary guard cannot see the
 * restricted tenant. Restriction is read on every call; nothing is deleted.
 */
export async function assertTenantNotRestricted(
  prisma: Pick<PrismaService, 'tenant_restriction_transitions'>,
  tenantId: string | null | undefined,
  now: Date = new Date(),
): Promise<void> {
  if (!tenantId) return;
  if (await isTenantRestrictedAt(prisma, tenantId, now)) {
    throw new UnauthorizedException(
      'This organisation is restricted. Please contact support.',
    );
  }
}
