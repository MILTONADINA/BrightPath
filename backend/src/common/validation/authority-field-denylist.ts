/**
 * Feature 53 FR-004: the closed, versioned list of field names a caller may
 * never supply as authority. The server derives these from the authenticated
 * principal (ADR-005, ADR-006). A DTO may declare one of them only through an
 * explicit, reviewed exception in AUTHORITY_FIELD_DECLARATION_EXCEPTIONS; an
 * undeclared occurrence is rejected as VALIDATION.FIELD.AUTHORITY_REJECTED
 * even when its value equals the caller's own (equal value is no exemption).
 *
 * Bump AUTHORITY_FIELD_DENYLIST_VERSION whenever the list changes.
 */
export const AUTHORITY_FIELD_DENYLIST_VERSION = 1;

export const AUTHORITY_FIELD_DENYLIST = [
  'tenant_id',
  'school_id',
  'organization_id',
  'role',
  'roles',
  'permissions',
  'is_admin',
  'created_by',
  'effect_id',
] as const;

export type AuthorityFieldName = (typeof AUTHORITY_FIELD_DENYLIST)[number];

/** snake/camel/case-insensitive key: `tenantId`, `Tenant_ID` and `tenant_id` match. */
function canonicalFieldKey(name: string): string {
  return name.replace(/[_-]/g, '').toLowerCase();
}

const DENYLIST_KEYS: ReadonlySet<string> = new Set(
  AUTHORITY_FIELD_DENYLIST.map(canonicalFieldKey),
);

export function isAuthorityFieldName(name: string): boolean {
  return DENYLIST_KEYS.has(canonicalFieldKey(name));
}
