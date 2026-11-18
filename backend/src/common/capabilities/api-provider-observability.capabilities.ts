/**
 * Feature 55 (BPB-API-PROVIDER-OBSERVABILITY) capability vocabulary.
 *
 * Grants are DENY-BY-DEFAULT: OWNER-GRANT-001 has not decided which roles (if
 * any) hold these capabilities, so every grant list is empty and every guarded
 * route answers 403 until a reviewed change adds a role here. Role labels,
 * rank and wildcards never create authority (RBAC.md); only an explicit entry
 * in API_PROVIDER_OBSERVABILITY_GRANTS does.
 *
 * - ops.evidence.read: control-plane read of operation evidence/completion
 *   (platform operator or named reviewer; never a tenant role).
 * - ops.signals.read: control-plane read of redacted production signals.
 * - provider.callback.receipt.read: tenant-scoped receipt read.
 * - provider.callback.reconcile: tenant-scoped reconciliation outcome; it can
 *   never initiate a new effect.
 */
export const API_PROVIDER_OBSERVABILITY_CAPABILITIES = [
  'ops.evidence.read',
  'ops.signals.read',
  'provider.callback.receipt.read',
  'provider.callback.reconcile',
] as const;

export type ApiProviderObservabilityCapability =
  (typeof API_PROVIDER_OBSERVABILITY_CAPABILITIES)[number];

/** Capabilities that are control-plane only and never held by a tenant role. */
export const API_PROVIDER_OBSERVABILITY_CONTROL_PLANE: ReadonlySet<ApiProviderObservabilityCapability> =
  new Set(['ops.evidence.read', 'ops.signals.read']);

/** OWNER-GRANT-001 undecided: no role holds any capability. */
export const API_PROVIDER_OBSERVABILITY_GRANTS: Readonly<
  Record<ApiProviderObservabilityCapability, readonly string[]>
> = Object.freeze({
  'ops.evidence.read': [],
  'ops.signals.read': [],
  'provider.callback.receipt.read': [],
  'provider.callback.reconcile': [],
});

/** Roles granted a capability (empty until OWNER-GRANT-001 is decided). */
export function apiProviderObservabilityGrantRoles(
  capability: ApiProviderObservabilityCapability,
): readonly string[] {
  return API_PROVIDER_OBSERVABILITY_GRANTS[capability] ?? [];
}

/** True only when one of `roles` is explicitly granted `capability`. */
export function holdsApiProviderObservabilityCapability(
  roles: readonly string[],
  capability: ApiProviderObservabilityCapability,
): boolean {
  const granted = apiProviderObservabilityGrantRoles(capability);
  if (granted.length === 0) return false;
  return roles.some((role) => granted.includes(role));
}
