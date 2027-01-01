/**
 * Platform duties of the operator that read the platform itself (feature 55
 * AC-J056-3). Admitted by a signed roster entry naming the duty plus a live
 * platform operator grant; no role label and no grant alone confers one.
 */
export const PLATFORM_OPERATIONS_CAPABILITIES = [
  'ops.platform_performance.read',
] as const;

export type PlatformOperationsCapability =
  (typeof PLATFORM_OPERATIONS_CAPABILITIES)[number];
