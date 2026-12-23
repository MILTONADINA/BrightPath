/**
 * Feature 30 FR-054: the source's own two profile reads, each with its own
 * tenant predicate (backend Prisma bypasses RLS).
 */
import {
  isLiveOperatorProfile,
  type RoleGrantClient,
} from './role-grant.resolver';

/** `tenantId` when the person is a live member of it, else undefined. */
export async function liveCallerTenant(
  client: RoleGrantClient,
  personId: string,
  tenantId: string,
): Promise<string | undefined> {
  const profile = await client.profiles.findFirst({
    where: { id: personId, tenant_id: tenantId, archived_at: null },
    select: { tenant_id: true, status: true, archived_at: true },
  });
  return isLiveOperatorProfile(profile)
    ? (profile?.tenant_id ?? undefined)
    : undefined;
}

/** FR-052: a platform operator has a live profile and no tenant. */
export async function isLiveOperator(
  client: RoleGrantClient,
  personId: string,
): Promise<boolean> {
  const profile = await client.profiles.findFirst({
    where: { id: personId, tenant_id: null, archived_at: null },
    select: { status: true, archived_at: true },
  });
  return isLiveOperatorProfile(profile) && profile !== null;
}
