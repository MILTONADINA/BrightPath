/**
 * Feature 83 capability vocabulary for privacy rights cases and restrictions.
 *
 * DENY BY DEFAULT: OWNER-GRANT-001 (which roles may handle rights cases) is
 * undecided, and LB-08-RIGHTS-MANUAL keeps BP-RIGHTS-* disabled in release 1
 * (rights are handled manually through the school as controller). Every grant
 * list is therefore EMPTY; RolesGuard fails closed on an empty @Roles() list,
 * so no principal reaches these routes until the owner records grants here.
 * Role rank or wildcards never create authority (INV-AUTHZ-001).
 */
import type { AppRole } from '../../auth/app-roles';

export const PRIVACY_RIGHTS_CAPABILITIES = [
  'privacy.rights_case.open',
  'privacy.rights_case.read',
  'privacy.rights_case.verify',
  'privacy.rights_case.decide',
  'privacy.rights_case.fulfil',
  'privacy.rights_case.close',
  'privacy.rights_case.appeal',
  'privacy.rights_case.export.prepare',
  'privacy.rights_case.export.issue',
  'privacy.rights_case.export.redeem',
  'privacy.correction.append',
  'privacy.restriction.apply',
  'privacy.restriction.lift',
  'privacy.restriction.read',
  'telemetry.signal_health.read',
] as const;
export type PrivacyRightsCapability =
  (typeof PRIVACY_RIGHTS_CAPABILITIES)[number];

export const PRIVACY_RIGHTS_GRANTS: Readonly<
  Record<PrivacyRightsCapability, readonly AppRole[]>
> = {
  'privacy.rights_case.open': [],
  'privacy.rights_case.read': [],
  'privacy.rights_case.verify': [],
  'privacy.rights_case.decide': [],
  'privacy.rights_case.fulfil': [],
  'privacy.rights_case.close': [],
  'privacy.rights_case.appeal': [],
  'privacy.rights_case.export.prepare': [],
  'privacy.rights_case.export.issue': [],
  'privacy.rights_case.export.redeem': [],
  'privacy.correction.append': [],
  'privacy.restriction.apply': [],
  'privacy.restriction.lift': [],
  'privacy.restriction.read': [],
  // OWNER-OPS-001 names no operator role yet: deny by default.
  'telemetry.signal_health.read': [],
};

export function privacyGrants(capability: PrivacyRightsCapability): AppRole[] {
  return [...PRIVACY_RIGHTS_GRANTS[capability]];
}
