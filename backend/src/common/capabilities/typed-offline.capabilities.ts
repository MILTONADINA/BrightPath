/**
 * Feature 39 (BPA-TYPED-OFFLINE) capability vocabulary.
 *
 * Deny by default: no role is granted any of these (OWNER-GRANT-001 is
 * undecided). Release control is additionally enforced today by the
 * PLATFORM_ADMIN role plus the BFF session channel in
 * release-control.controller.ts; these labels create no authority on their own.
 */
export const TYPED_OFFLINE_CAPABILITIES = [
  'release.control.admit',
  'release.control.activate',
  'release.control.rollback',
  'release.control.disable',
  'release.control.receipts.read',
] as const;
export type TypedOfflineCapability = (typeof TYPED_OFFLINE_CAPABILITIES)[number];

/** Role -> capabilities. Empty until the owner decides OWNER-GRANT-001. */
export const TYPED_OFFLINE_GRANTS: Readonly<Record<string, readonly TypedOfflineCapability[]>> = {};

export function hasTypedOfflineCapability(role: string, capability: TypedOfflineCapability): boolean {
  return TYPED_OFFLINE_GRANTS[role]?.includes(capability) === true;
}
