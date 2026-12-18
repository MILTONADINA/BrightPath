/**
 * Leaf module (no imports) so every reader can spread the list at module load
 * without an import cycle through the authorization snapshot.
 *
 * Profile statuses that end API access (R4-06). The single list every guard,
 * the strategy and the passkey/impersonation paths read (INV-AUTHZ-195).
 * `compromised` is the feature-21 account state that BLUEPRINT.md (3.9 and
 * "Refresh, logout, and bounded revocation propagation" item 2) requires to
 * deny new work at the next protected boundary, exactly like suspension.
 */
export const DISABLED_PROFILE_STATUSES: readonly string[] = Object.freeze([
  'suspended',
  'compromised',
  'archived',
  'disabled',
]);
