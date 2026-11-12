/**
 * Presentation-only access mirror for the roster batch screen.
 *
 * Mirrors backend `FEATURE96_ROLE_GRANTS` (backend/src/common/capabilities/
 * feature96.capabilities.ts): only the school administrator holds
 * BP-LEARNER-ONBOARD-BATCH-001:*; the platform operator has no school-content
 * capability (LB-06-F09). Deny by default: any other role sees "denied". The
 * backend re-checks every call; a 401/403 from it also shows "denied".
 */
export const ROSTER_BATCH_ROLES: readonly string[] = ['admin'];

export function canUseRosterBatch(hasRole: (role: string) => boolean): boolean {
  return ROSTER_BATCH_ROLES.some((role) => hasRole(role));
}
