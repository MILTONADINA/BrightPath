import { APP_ROLES, type AppRole } from '../../auth/app-roles';

/**
 * BPA-SESSION-CUSTODY (feature 34) operator capabilities.
 *
 * Every capability here is an operator-run control-plane action (spec API
 * Requirements: "Platform operator" only; Data Ownership: inventories and
 * rehearsal receipts are readable only by platform operators, school roles
 * have no path to them). The grant table is closed and deny-by-default: a
 * capability absent from it, or a role absent from its list, is denied. The
 * only role named is the tenant-global platform administrator the spec cites
 * (`@Roles(UserRole.PLATFORM_ADMIN)` on GET /platform/system/health); no
 * school role is ever granted (OWNER-GRANT-001 widens nothing here).
 */
export const SESSION_CUSTODY_CAPABILITIES = {
  LEGACY_INVENTORY_RUN: 'session_custody.legacy_inventory.run',
  LEGACY_REHEARSAL_RECORD: 'session_custody.legacy_rehearsal.record',
  PARAMETER_COMPARISON_RECORD: 'session_custody.parameter_comparison.record',
  CUSTODY_VERDICT_RECORD: 'session_custody.custody_verdict.record',
} as const;

export type SessionCustodyCapability =
  (typeof SESSION_CUSTODY_CAPABILITIES)[keyof typeof SESSION_CUSTODY_CAPABILITIES];

const OPERATOR_ONLY: readonly AppRole[] = [APP_ROLES.PLATFORM_ADMIN];

export const SESSION_CUSTODY_CAPABILITY_GRANTS: Readonly<
  Record<SessionCustodyCapability, readonly AppRole[]>
> = {
  [SESSION_CUSTODY_CAPABILITIES.LEGACY_INVENTORY_RUN]: OPERATOR_ONLY,
  [SESSION_CUSTODY_CAPABILITIES.LEGACY_REHEARSAL_RECORD]: OPERATOR_ONLY,
  [SESSION_CUSTODY_CAPABILITIES.PARAMETER_COMPARISON_RECORD]: OPERATOR_ONLY,
  [SESSION_CUSTODY_CAPABILITIES.CUSTODY_VERDICT_RECORD]: OPERATOR_ONLY,
};

/** Deny-by-default lookup: unknown capability = no role. */
export function rolesGrantedCustodyCapability(
  capability: string,
): readonly AppRole[] {
  return (
    (SESSION_CUSTODY_CAPABILITY_GRANTS as Record<string, readonly AppRole[]>)[
      capability
    ] ?? []
  );
}
