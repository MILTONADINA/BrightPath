import type { IdentityCapability } from '../common/capabilities/identity.capabilities';

export type IdentityCapabilityGrants = Readonly<
  Record<string, readonly IdentityCapability[]>
>;

/**
 * Feature 21 US-21.8 / US-21.9 on LOCAL STAGING ONLY (delegated decision
 * 2026-11-24 for OWNER-GRANT-001 / P3 matrix Q-09, owner may reverse).
 *
 * The production map IDENTITY_CAPABILITY_GRANTS stays empty until
 * OWNER-GRANT-001 is decided. This staging map is carried only by a release
 * admission set that the staging boot-policy loader resolved from a signed
 * local staging manifest; a release-restricted runtime refuses that
 * configuration at boot, so production never holds it. The school
 * administrator (`admin`) may record and read guardian and payer
 * relationships; every other purpose and role stays denied, and the
 * purpose must still be admitted by the same manifest (RelationshipReleaseGate).
 */
export const STAGING_IDENTITY_CAPABILITY_GRANTS: IdentityCapabilityGrants =
  Object.freeze({
    admin: Object.freeze<IdentityCapability[]>([
      'relationship.guardian.write',
      'relationship.payer.write',
      'relationship.read',
    ]),
  });

export const EMPTY_IDENTITY_CAPABILITY_GRANTS: IdentityCapabilityGrants =
  Object.freeze({});
