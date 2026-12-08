import type { SnapshotRoleRow } from './request-authorization-snapshot.helper';
import { isReadonlyArray } from '../common/readonly-array.helper';
import { normalizeRole } from './app-roles';

/**
 * OWNER-IDENTITY-001 Option A (DECIDED 2026-11-17) and
 * OWNER-IDENTITY-001-MFA-WIDEN (features/feature-05-auth-ceremonies.md):
 * TOTP MFA is REQUIRED for the platform-operator and school-administrator
 * principals "defined by live grants"; every other principal (teacher,
 * finance preparer/approver) is password-only in release 1 unless the tenant
 * sets require_mfa (BP-IDENTITY-MFA-001, BP-SESSION-ELEVATE-001).
 *
 * The population is read ONLY from the request snapshot's live `user_roles`
 * rows (server-side principal state). It never reads a token role label,
 * `app_metadata`, a client header, the portal's role list or the RolesGuard
 * rank map, and it is a closed set of exact labels, never a rank comparison
 * (docs/architecture/RBAC.md: no numeric level is an authorization decision).
 *
 * Label mapping (OWNER-GRANT-001 Option A names the roles; the live table
 * still carries legacy labels):
 * - platform operator: `platform_admin`, and the legacy `super_admin` that
 *   the platform-admin check (platform-hod-audit.service.ts) also honours;
 * - school administrator: `admin` and its alias `school_admin`, plus the
 *   legacy labels that can still issue grants through POST /user-roles
 *   (USER_ADMIN_ROLES: `principal`, `owner`, `org_admin`) and the
 *   `school_owner` alias of `owner`. The decision's reason is that "accounts
 *   that can provision tenants or issue grants are not one password away from
 *   compromise", so a grant-issuing legacy label is treated as a school
 *   administrator (deny-by-default) until the release-1 role catalogue
 *   retires it.
 */
export const MFA_REQUIRED_PRINCIPAL_ROLES: ReadonlySet<string> = Object.freeze(
  new Set<string>([
    // Platform operator.
    'platform_admin',
    'super_admin',
    // School administrator.
    'admin',
    'school_admin',
    'principal',
    'owner',
    'school_owner',
    'org_admin',
  ]),
);

function normalise(label: unknown): string {
  return typeof label === 'string' ? label.trim().toLowerCase() : '';
}

/**
 * AUTH-067 / INV-SEC-122: RolesGuard admits a stored label through
 * normalizeRole (ROLE_ALIASES, e.g. `headmaster` -> `principal`), so the
 * population is matched on the exact label AND on the canonical role the
 * route guard would admit it as. Stricter only: an alias never leaves it.
 */
function inPopulation(label: unknown): boolean {
  const exact = normalise(label);
  if (exact === '') return false;
  if (MFA_REQUIRED_PRINCIPAL_ROLES.has(exact)) return true;
  const canonical = normalizeRole(exact);
  return canonical !== null && MFA_REQUIRED_PRINCIPAL_ROLES.has(canonical);
}

/**
 * True when any live role row of the principal places it in the
 * MFA-required population. Missing or malformed rows add nothing; the rule
 * can only make the policy stricter, never grant access.
 */
export function principalRequiresMfa(
  roleRows: readonly Pick<SnapshotRoleRow, 'role'>[] | null | undefined,
): boolean {
  if (!isReadonlyArray(roleRows)) return false;
  return roleRows.some((row) => inPopulation(row?.role));
}
