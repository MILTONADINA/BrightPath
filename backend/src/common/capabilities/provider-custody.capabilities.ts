/**
 * Feature 73 (BPB-PROVIDER-CUSTODY) working capability vocabulary.
 *
 * Grants are DENY-BY-DEFAULT: OWNER-GRANT-001 is undecided, so no role is
 * granted any of these capabilities here. Until ADR-007 admits an operation
 * catalogue, routes are additionally closed by ProviderCustodyAdmissionGuard
 * (every flag off) and narrowed by role sets; role rank never grants
 * authority (INV-AUTHZ-001).
 */
export const PROVIDER_CUSTODY_CAPABILITIES = [
  'integration.oauth.connect',
  'integration.oauth.disconnect',
  'integration.provider_decision.read',
  'integration.provider_decision.invalidate',
  'integration.classroom.sync',
  'file.lifecycle.scan',
  'file.lifecycle.reject',
  'file.lifecycle.attach',
] as const;
export type ProviderCustodyCapability =
  (typeof PROVIDER_CUSTODY_CAPABILITIES)[number];

/** Role -> capability grants. Empty: OWNER-GRANT-001 is undecided. */
export const PROVIDER_CUSTODY_GRANTS: Readonly<
  Record<string, readonly ProviderCustodyCapability[]>
> = Object.freeze({});

export function hasProviderCustodyCapability(
  roles: readonly string[],
  capability: ProviderCustodyCapability,
  grants: Readonly<
    Record<string, readonly ProviderCustodyCapability[]>
  > = PROVIDER_CUSTODY_GRANTS,
): boolean {
  return roles.some((r) => grants[r]?.includes(capability) === true);
}
