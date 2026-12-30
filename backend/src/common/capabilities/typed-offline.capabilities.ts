/**
 * Feature 39 (BPA-TYPED-OFFLINE) capability vocabulary.
 *
 * Deny by default: no role is granted any of these (OWNER-GRANT-001 is
 * undecided). release-control.controller.ts requires the BFF session channel,
 * the PLATFORM_ADMIN route role AND the operation's capability below
 * (release-control-capability.helper.ts, FR-015), so with these grants empty
 * every release-control operation, emergency disable included, is denied.
 */
export const TYPED_OFFLINE_CAPABILITIES = [
  'release.control.admit',
  'release.control.activate',
  'release.control.rollback',
  'release.control.disable',
  'release.control.receipts.read',
] as const;
export type TypedOfflineCapability =
  (typeof TYPED_OFFLINE_CAPABILITIES)[number];

/** Role -> capabilities. Empty until the owner decides OWNER-GRANT-001. */
export const TYPED_OFFLINE_GRANTS: Readonly<
  Record<string, readonly TypedOfflineCapability[]>
> = {};

export function hasTypedOfflineCapability(
  role: string,
  capability: TypedOfflineCapability,
): boolean {
  return TYPED_OFFLINE_GRANTS[role]?.includes(capability) === true;
}
