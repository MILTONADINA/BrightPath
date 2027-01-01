/**
 * Feature 55 (BPB-API-PROVIDER-OBSERVABILITY) capability vocabulary.
 *
 * PROVISIONAL, the owner confirms before main. Role labels, rank and wildcards
 * never create authority (RBAC.md).
 *
 * - ops.evidence.read, ops.signals.read: platform duties. A signed operator
 *   roster entry naming the capability plus a live platform_operator grant.
 * - provider.callback.receipt.read, provider.callback.reconcile: school duties,
 *   named school capabilities of the closed catalogue. Reconciling can never
 *   initiate a new effect.
 */
export const API_PROVIDER_OBSERVABILITY_CAPABILITIES = [
  'ops.evidence.read',
  'ops.signals.read',
  'provider.callback.receipt.read',
  'provider.callback.reconcile',
] as const;

export type ApiProviderObservabilityCapability =
  (typeof API_PROVIDER_OBSERVABILITY_CAPABILITIES)[number];
