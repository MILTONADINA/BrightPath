// INV-SEC-043: caller-supplied provider credentials are probed only for a
// tenant administrator (or a platform administrator). Any active tenant member
// could otherwise use the connection-test endpoints as an oracle that validates
// arbitrary provider credentials from the platform's network identity.
//
// Fails closed: a resolved read error throws PlatformRoleLookupUnavailableError,
// which every handler's catch maps to the one 503 (INV-SEC-039). The tenant id
// comes from verifyUser, which already read and validated the profile, so no
// second profile read with a different filter exists.
import {
  isPlatformAdmin,
  PlatformRoleLookupUnavailableError,
  serviceClient,
} from "./test-connection-auth.ts";

export interface TenantRoleRow {
  role?: string | null;
}

const TENANT_ADMIN_ROLES = new Set(["admin", "school_admin", "principal"]);

export function hasTenantAdminRole(
  roles: TenantRoleRow[] | null | undefined,
): boolean {
  return (roles ?? []).some((row) =>
    typeof row.role === "string" &&
    TENANT_ADMIN_ROLES.has(row.role.trim().toLowerCase())
  );
}

/**
 * @returns true when the verified caller may have the endpoint probe
 *          credentials they supplied: a tenant-less platform grant, or a
 *          tenant-wide (organization-less) admin row for their own tenant.
 *          A school-scoped row never qualifies.
 * @throws PlatformRoleLookupUnavailableError on any resolved read error.
 */
export async function maySubmitProbeCredentials(
  auth: { userId: string; tenantId: string | null },
): Promise<boolean> {
  const db = serviceClient();
  if (await isPlatformAdmin(db, auth.userId)) return true;
  if (!auth.tenantId) return false;
  const { data: roles, error } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", auth.userId)
    .eq("tenant_id", auth.tenantId)
    // Tenant-level probe: only a tenant-wide grant qualifies. A school-scoped
    // row (user_roles.organization_id, renamed from school_id by migration
    // 20260504000001) never authorises it (INV-SEC-039 stance).
    .is("organization_id", null);
  if (error) throw new PlatformRoleLookupUnavailableError();
  return hasTenantAdminRole(roles);
}
