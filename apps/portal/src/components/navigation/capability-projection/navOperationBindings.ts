/**
 * Explicit bindings from FIRST_SCHOOL_PORTAL_V1 list A. Other navigation
 * entries remain absent until an accepted operation is bound. Role labels
 * cannot admit an entry; filterNavigation also requires the live projection.
 * School access opens on revoke admission so containment remains reachable
 * when issue is unavailable. The page gates both mutations independently.
 */
export const NAV_OPERATION_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  '/admin/role-grants': 'BP-GRANT-REVOKE-001',
});
