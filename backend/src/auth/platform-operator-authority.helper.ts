/**
 * INV-AUTHZ-350: the ONE rule for a platform role label. A role label never
 * creates authority. A `platform_admin` (or alias `super_admin`) `user_roles`
 * row counts only for a principal with no tenant, on a row with no tenant and
 * no school, while that principal holds a live PLATFORM `platform_operator`
 * grant (window, revocation and profile liveness are the grant reader's).
 * Every reader of role rows that can admit on the platform label goes through
 * this file. It only removes rows; it never adds authority, and a grant read
 * that fails propagates to the caller, which refuses.
 */
import { APP_ROLES, normalizeRole } from './app-roles';
import {
  holdsLivePlatformOperator,
  type RoleGrantClient,
} from './role-grants/role-grant.resolver';

export interface PlatformLabelRow {
  readonly role: string;
  readonly tenant_id?: string | null;
  readonly organization_id?: string | null;
}

export function isPlatformLabel(role: string): boolean {
  return normalizeRole(role) === APP_ROLES.PLATFORM_ADMIN;
}

/**
 * INV-AUTHZ-353: `vendor` is a platform role too (aggregate reads only). No
 * grant exists for it, so only a row with no tenant and no school counts.
 */
function isVendorLabel(role: string): boolean {
  return normalizeRole(role) === APP_ROLES.VENDOR;
}

const filedInside = (row: PlatformLabelRow): boolean =>
  (row.tenant_id ?? null) !== null || (row.organization_id ?? null) !== null;

export { holdsLivePlatformOperator };

/**
 * For reads made inside one tenant: a platform or vendor label filed under a
 * tenant or school never counts, whatever grants exist. No grant read.
 */
export function withoutPlatformLabels<T extends PlatformLabelRow>(
  rows: readonly T[],
): T[] {
  return rows.filter(
    (row) => !isPlatformLabel(row.role) && !isVendorLabel(row.role),
  );
}

/**
 * For reads that may return tenant-less rows. The query must select
 * `organization_id` (and `tenant_id` when it can return tenant rows). The grant
 * store is read only when a platform label is present.
 */
export async function withoutUnprovenPlatformLabels<T extends PlatformLabelRow>(
  client: RoleGrantClient,
  principalId: string,
  stored: readonly T[],
): Promise<T[]> {
  const rows = stored.filter(
    (row) => !(isVendorLabel(row.role) && filedInside(row)),
  );
  if (!rows.some((row) => isPlatformLabel(row.role))) return rows;
  const proven = await holdsLivePlatformOperator(client, principalId);
  return rows.filter(
    (row) =>
      !isPlatformLabel(row.role) ||
      (proven &&
        (row.tenant_id ?? null) === null &&
        (row.organization_id ?? null) === null),
  );
}
