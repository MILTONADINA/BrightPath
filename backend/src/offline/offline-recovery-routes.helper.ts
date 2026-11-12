import {
  OFFLINE_RECOVERY_POLICY_INPUT,
  filterAdmittedOperations,
  runtimeAdmittedTuples,
  type OfflineRecoveryOperation,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoveryProfileKey,
} from '../common/graph-offline-recovery-policy-helper';

/**
 * Feature 28 FR-003 / US-28.2: the published (OpenAPI, global /api/v1 prefix)
 * route of every offline-recovery handler and the operation class its
 * @OfflineRecoveryOperationGate names. It is the bridge a generated-client
 * projection uses to drop unadmitted operations from the TypeScript and Dart
 * operation lists; it grants nothing.
 *
 * Keep in step with the gated handlers in backend/src/offline and
 * backend/src/sync (the generated-contract spec fails when a gated OpenAPI
 * operation is missing here).
 */
export interface OfflineRecoveryRoute {
  readonly method: 'get' | 'post' | 'patch' | 'delete';
  readonly path: string;
  readonly operation: OfflineRecoveryOperation;
}

export const OFFLINE_RECOVERY_ROUTES: readonly OfflineRecoveryRoute[] =
  Object.freeze([
    { method: 'get', path: '/api/v1/lms/offline/packs', operation: 'offline.pack.list' },
    { method: 'post', path: '/api/v1/lms/offline/packs', operation: 'offline.pack.create' },
    {
      method: 'post',
      path: '/api/v1/lms/offline/packs/{id}/download',
      operation: 'offline.pack.download',
    },
    { method: 'get', path: '/api/v1/offline/preload', operation: 'offline.preload' },
    { method: 'post', path: '/api/v1/sync/offline-pack', operation: 'sync.offline_pack' },
    {
      method: 'get',
      path: '/api/v1/sync/conflicts/{table}/{id}',
      operation: 'sync.conflict_read',
    },
    { method: 'post', path: '/api/v1/sync/{table}', operation: 'sync.replay' },
    { method: 'post', path: '/api/v1/sync/record/{table}', operation: 'sync.replay' },
    { method: 'patch', path: '/api/v1/sync/record/{table}/{id}', operation: 'sync.replay' },
    { method: 'delete', path: '/api/v1/sync/record/{table}/{id}', operation: 'sync.replay' },
    { method: 'post', path: '/api/v1/sync/intents', operation: 'sync.replay' },
    { method: 'post', path: '/api/v1/sync/intents/batch', operation: 'sync.replay' },
    {
      method: 'get',
      path: '/api/v1/sync/intents/{intentId}/status',
      operation: 'sync.replay',
    },
  ] as const);

/**
 * The offline-recovery routes a generated client may list for the given
 * server-derived keys: only routes whose operation is admitted for EVERY key.
 * No key, or the non-activating FIRST_SCHOOL_PORTAL_V1 input, lists none.
 */
export function admittedOfflineRecoveryRoutes(
  keys: readonly OfflineRecoveryProfileKey[],
  now: Date,
  input: OfflineRecoveryPolicyInput = OFFLINE_RECOVERY_POLICY_INPUT,
  routes: readonly OfflineRecoveryRoute[] = OFFLINE_RECOVERY_ROUTES,
): OfflineRecoveryRoute[] {
  if (keys.length === 0) return [];
  const tuples = runtimeAdmittedTuples(input);
  let kept = [...routes];
  for (const key of keys) {
    kept = filterAdmittedOperations(
      kept,
      (route) => route.operation,
      tuples,
      input.cohorts,
      key,
      now,
    );
  }
  return kept;
}
