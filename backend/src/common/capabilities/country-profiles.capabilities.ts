/**
 * Feature 11 — country-profile capabilities (Data Ownership & Isolation,
 * "Authority"; FR-005, FR-010).
 *
 * The capability, not a role label, is the authority. `ADMIN` / `PRINCIPAL` /
 * `PLATFORM_ADMIN` grant nothing by themselves, and no role rank or wildcard
 * creates a grant (CLAUDE.md rule 10).
 *
 * OWNER-GRANT-001 (who holds which capability) is UNDECIDED, so the grant
 * table below is EMPTY and every check denies. Granting a capability is a
 * reviewed edit of COUNTRY_PROFILE_CAPABILITY_GRANTS backed by an owner
 * receipt; there is no environment switch and no fallback.
 *
 * FR-005: this module decides authority from capability ids and the caller's
 * role rows only. It never reads a configured label value (gender, religion,
 * disability, family relationship): labels can never become an authorization
 * or adverse-decision proxy.
 */

export const COUNTRY_PROFILE_CAPABILITIES = Object.freeze({
  /** Select the exact profile version a school uses (PUT /settings/country-profile). */
  SELECT: 'settings.country_profile.select',
  /** Configure a purpose-bound label set (PUT /settings/locale/labels). */
  LABELS_MANAGE: 'settings.labels.manage',
  /**
   * Publish/retire a platform catalogue version (PUT /platform/country-profiles/:code)
   * and see non-EVIDENCED catalogue rows. Platform operator only.
   */
  CATALOGUE_PUBLISH: 'platform.country_profile.publish',
} as const);

export type CountryProfileCapability =
  (typeof COUNTRY_PROFILE_CAPABILITIES)[keyof typeof COUNTRY_PROFILE_CAPABILITIES];

const KNOWN_CAPABILITIES: ReadonlySet<string> = new Set(
  Object.values(COUNTRY_PROFILE_CAPABILITIES),
);

export function isCountryProfileCapability(
  value: unknown,
): value is CountryProfileCapability {
  return typeof value === 'string' && KNOWN_CAPABILITIES.has(value);
}

/** One approved grant: a role row holding `role` in a scope gains `capability`. */
export interface CountryProfileCapabilityGrant {
  readonly capability: CountryProfileCapability;
  /** Normalized role name of the authorizing `user_roles` row. */
  readonly role: string;
  /** Owner receipt that approved this grant (OWNER-GRANT-001). */
  readonly receipt: string;
}

/**
 * Deny-by-default: OWNER-GRANT-001 is undecided, so no grant exists.
 * Adding a row here is the ONLY way a capability becomes reachable.
 */
export const COUNTRY_PROFILE_CAPABILITY_GRANTS: readonly CountryProfileCapabilityGrant[] =
  Object.freeze([]);

/** A caller role row reduced to what a capability decision needs. */
export interface CountryProfileRoleRow {
  readonly role: string;
  readonly organization_id?: string | null;
}

export interface CountryProfileCapabilityQuery {
  readonly capability: string;
  readonly roleRows: readonly CountryProfileRoleRow[];
  /**
   * Leaf school the operation acts in. `null` is used only for the
   * tenant-agnostic platform catalogue capability.
   */
  readonly organizationId: string | null;
  readonly grants?: readonly CountryProfileCapabilityGrant[];
}

/**
 * True only when an approved grant names this capability AND a role row of the
 * caller that holds the granted role applies at the requested leaf
 * (the row's school, or a tenant-wide NULL row). Unknown capability ids,
 * empty grant tables and missing role rows all deny.
 */
export function holdsCountryProfileCapability(
  query: CountryProfileCapabilityQuery,
): boolean {
  if (!isCountryProfileCapability(query.capability)) return false;
  const grants = query.grants ?? COUNTRY_PROFILE_CAPABILITY_GRANTS;
  const grantedRoles = new Set(
    grants
      .filter((grant) => grant.capability === query.capability)
      .filter((grant) => grant.receipt.trim().length > 0)
      .map((grant) => grant.role.trim().toLowerCase()),
  );
  if (grantedRoles.size === 0) return false;
  return query.roleRows.some((row) => {
    if (!grantedRoles.has(row.role.trim().toLowerCase())) return false;
    const rowOrg = row.organization_id ?? null;
    if (query.capability === COUNTRY_PROFILE_CAPABILITIES.CATALOGUE_PUBLISH) {
      // The platform catalogue is tenant-agnostic: only a global row counts.
      return rowOrg === null && query.organizationId === null;
    }
    if (query.organizationId === null) return false;
    return rowOrg === null || rowOrg === query.organizationId;
  });
}
