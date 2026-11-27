/**
 * Capability vocabulary of feature 57 (offline sync), BP-OFFLINE-CONFLICT-001.
 *
 * Names are working labels (CAPABILITY-NAMES, features/feature-57): the target
 * shape domain.resource.action is assigned together with catalogue_operation_id
 * at the LB-09 row freeze. Declaring a name creates NO authority. Grants stay
 * deny-by-default under OWNER-GRANT-001: until a grant source exists, authority
 * for these operations comes only from the actor's current role rows in the
 * school the target record belongs to (ADR-006), re-checked on every call.
 */
export const OFFLINE_SYNC_CAPABILITIES = [
  'sync.conflict.read',
  'sync.conflict.resolve',
  'sync.intent.status.read',
  // US-57.1 (FR-001, FR-003): no grant source exists, so these create no
  // authority; the staff preload role rows in the leased school decide.
  'sync.dataset.preload',
  'sync.lease.renew',
] as const;

export type OfflineSyncCapability = (typeof OFFLINE_SYNC_CAPABILITIES)[number];
