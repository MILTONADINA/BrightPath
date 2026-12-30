/**
 * Feature 80 platform-operator catalogue capabilities.
 *
 * Rotating, approving, reading key versions and reading release evidence are
 * platform-operator capabilities (Data Ownership: "role rank grants none").
 * Grants are DENY BY DEFAULT: who holds them is OWNER-GRANT-001, which is
 * undecided, so the grant table is empty and every operation answers 403
 * until the owner records the grant. Tenant administrators never hold them.
 */

export const SECURITY_KEYS_CAPABILITIES = [
  'security.keys.read',
  'security.keys.rotate.request',
  'security.keys.rotate.approve',
  'security.release_evidence.read',
] as const;
export type SecurityKeysCapability =
  (typeof SECURITY_KEYS_CAPABILITIES)[number];

/**
 * Principal ids (platform operator user ids) granted each capability. Empty
 * until OWNER-GRANT-001 is decided; never derived from a role label.
 */
const GRANTS: Readonly<Record<SecurityKeysCapability, readonly string[]>> =
  Object.freeze({
    'security.keys.read': [],
    'security.keys.rotate.request': [],
    'security.keys.rotate.approve': [],
    'security.release_evidence.read': [],
  });

export function holdsSecurityKeysCapability(
  principalId: string | undefined,
  capability: SecurityKeysCapability,
  grants: Readonly<Record<SecurityKeysCapability, readonly string[]>> = GRANTS,
): boolean {
  if (!principalId) return false;
  return grants[capability].includes(principalId);
}
