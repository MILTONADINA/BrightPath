import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { RequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';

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
  prisma: Pick<PrismaService, 'tenants'>,
  tenantId: string | null | undefined,
): Promise<void> {
  if (!tenantId) return;

  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { status: true, is_active: true },
  });

  if (isTenantRowInactive(tenant)) throw tenantInactive();
}

/** The one liveness rule for a tenants row (live read and snapshot alike). */
export function isTenantRowInactive(
  row: { status?: string | null; is_active?: boolean | null } | null | undefined,
): boolean {
  return (
    !row ||
    row.is_active === false ||
    INACTIVE_TENANT_STATUSES.includes(String(row.status ?? '').toLowerCase())
  );
}

function tenantInactive(): UnauthorizedException {
  return new UnauthorizedException(
    'This organisation is no longer active. Please contact support.',
  );
}

/**
 * FR-014: the authentication boundary decides tenant liveness from the
 * request's immutable authorization snapshot, so the strategy and every later
 * guard see the same tenant state. Same outcome as assertTenantActive: a
 * principal without a tenant (platform admin) passes; a tenant row that is
 * missing, deactivated or in a terminal status is refused with 401.
 *
 * assertTenantActive stays for paths that check a tenant OTHER than the
 * request principal's (platform decommission, impersonation target).
 */
export function assertSnapshotTenantActive(
  snapshot: Pick<RequestAuthorizationSnapshot, 'principalTenantId' | 'tenantState'>,
): void {
  if (!snapshot.principalTenantId) return;
  if (!snapshot.tenantState || snapshot.tenantState.inactive) {
    throw tenantInactive();
  }
}
