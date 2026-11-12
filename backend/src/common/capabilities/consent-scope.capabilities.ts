/**
 * Feature 83 capability vocabulary for specific, versioned consent grants
 * (FR-007 / FR-008 / US-83.5, BP-BLUEPRINT-0434-CONSENT-001).
 *
 * DENY BY DEFAULT: OWNER-GRANT-001 (which roles may grant, withdraw or check
 * scoped consent) is undecided, and BP-BLUEPRINT-0434-CONSENT-001 is a
 * FULL_SCOPE_PROPOSAL_UNAPPROVED control prerequisite with no consent flow in
 * the staff-only FIRST_SCHOOL_PORTAL_V1 profile. Every grant list is therefore
 * EMPTY; RolesGuard fails closed on an empty @Roles() list, so no principal
 * reaches these routes until the owner records grants here. Role rank or
 * wildcards never create authority (INV-AUTHZ-001).
 */
import type { AppRole } from '../../auth/app-roles';

export const CONSENT_SCOPE_CAPABILITIES = [
  'consent.scoped.grant',
  'consent.scoped.withdraw',
  'consent.scoped.check',
] as const;
export type ConsentScopeCapability =
  (typeof CONSENT_SCOPE_CAPABILITIES)[number];

export const CONSENT_SCOPE_GRANTS: Readonly<
  Record<ConsentScopeCapability, readonly AppRole[]>
> = {
  'consent.scoped.grant': [],
  'consent.scoped.withdraw': [],
  'consent.scoped.check': [],
};

export function consentScopeGrants(
  capability: ConsentScopeCapability,
): AppRole[] {
  return [...CONSENT_SCOPE_GRANTS[capability]];
}
