/**
 * Journey-level offline-boundary rules for the PWA fallback and the native
 * apps (feature 27 FR-003, FR-004, FR-005, FR-009, FR-010, FR-011).
 *
 * Pure functions. The admitted set always comes from the release profile;
 * installing a client, registering a worker or holding a role never widens it.
 */
import {
  BoundaryDecision,
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  NativeAdmittedOperation,
  OfflineBoundaryProfile,
  PwaJourneyPartition,
} from './graph-offline-boundaries-policy.helper';

const deny = (reason: string): BoundaryDecision => ({ allowed: false, reason });

/** FR-011: with PWA mode off no worker registers and every store is purged. */
export function pwaRegistrationAllowed(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): boolean {
  return profile.pwaMode === 'on' && profile.pwaJourneys.length > 0;
}

/**
 * FR-009: every admitted journey declares its own stores, types, retention and
 * purge rule, and no store or resource is shared across journeys. Returns the
 * violations; an empty list means the partitioning is well formed.
 */
export function pwaPartitionViolations(
  journeys: readonly PwaJourneyPartition[],
): string[] {
  const violations: string[] = [];
  const storeOwner = new Map<string, string>();
  const resourceOwner = new Map<string, string>();
  const seen = new Set<string>();
  for (const journey of journeys) {
    const id = journey.journeyId;
    if (!id) violations.push('journey_id_missing');
    if (seen.has(id)) violations.push(`journey_duplicated:${id}`);
    seen.add(id);
    if (journey.stores.length === 0) violations.push(`stores_missing:${id}`);
    if (journey.projectionTypes.length + journey.intentTypes.length === 0) {
      violations.push(`types_missing:${id}`);
    }
    if (!journey.retentionRule) violations.push(`retention_missing:${id}`);
    if (!journey.purgeRule) violations.push(`purge_missing:${id}`);
    for (const store of journey.stores) {
      const owner = storeOwner.get(store);
      if (owner && owner !== id) violations.push(`store_shared:${store}`);
      storeOwner.set(store, id);
    }
    for (const resource of journey.cacheResources) {
      if (isSignedPrivateUrl(resource)) {
        violations.push(`signed_url_declared:${id}`);
      }
      const owner = resourceOwner.get(resource);
      if (owner && owner !== id) violations.push(`resource_shared:${resource}`);
      resourceOwner.set(resource, id);
    }
  }
  return violations;
}

const SIGNATURE_PARAMS = [
  'token',
  'signature',
  'sig',
  'x-amz-signature',
  'x-amz-credential',
  'x-goog-signature',
  'expires',
  'se',
  'sp',
  'sv',
];

/** A URL that carries a signing, token or expiry query parameter is a private signed URL. */
export function isSignedPrivateUrl(url: string): boolean {
  const query = url.indexOf('?');
  if (query < 0) return url.includes('/storage/v1/object/sign/');
  const params = new URLSearchParams(url.slice(query + 1));
  for (const key of params.keys()) {
    if (SIGNATURE_PARAMS.includes(key.toLowerCase())) return true;
  }
  return url.includes('/storage/v1/object/sign/');
}

export interface CacheInventoryEntry {
  readonly url: string;
}
export interface ReplayInventoryEntry {
  readonly journeyId: string;
  readonly intentType: string;
}

/**
 * FR-010: the cache inventory may hold only exact resources of an admitted
 * journey; a signed private URL or an unrelated route is never retained.
 * Returns the entries that must be evicted.
 */
export function pwaCacheViolations(
  entries: readonly CacheInventoryEntry[],
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): CacheInventoryEntry[] {
  const admitted = pwaRegistrationAllowed(profile);
  const allowed = new Set(profile.pwaJourneys.flatMap((j) => j.cacheResources));
  return entries.filter(
    (e) => !admitted || isSignedPrivateUrl(e.url) || !allowed.has(e.url),
  );
}

/** FR-010: replay holds only declared intent types of an admitted journey; never a generic write. */
export function pwaReplayViolations(
  entries: readonly ReplayInventoryEntry[],
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): ReplayInventoryEntry[] {
  if (!pwaRegistrationAllowed(profile)) return [...entries];
  return entries.filter((e) => {
    const journey = profile.pwaJourneys.find(
      (j) => j.journeyId === e.journeyId,
    );
    return !journey || !journey.intentTypes.includes(e.intentType);
  });
}

export type NativeOperationState = 'absent' | 'ready' | 'needs_connection';

function admittedOperation(
  operationId: string,
  profile: OfflineBoundaryProfile,
): NativeAdmittedOperation | undefined {
  return profile.nativeOperations.find(
    (op) => op.catalogueOperationId === operationId,
  );
}

/**
 * FR-003 / FR-004: an unadmitted operation is absent online and offline. An
 * admitted effectful-provider operation (payment settlement) needs a
 * connection and is never offered offline; an admitted operation without
 * offline evidence needs a connection too.
 */
export function nativeOperationState(
  operationId: string,
  online: boolean,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): NativeOperationState {
  const op = admittedOperation(operationId, profile);
  if (!op) return 'absent';
  if (online) return 'ready';
  return op.offline && !op.effectfulProvider ? 'ready' : 'needs_connection';
}

/** FR-003 / FR-005: only an admitted, offline-proven, non-provider operation may queue a record. */
export function nativeMayQueue(
  operationId: string,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): BoundaryDecision {
  const op = admittedOperation(operationId, profile);
  if (!op) return deny('not_admitted');
  if (op.effectfulProvider) return deny('provider_effect_never_queued');
  if (!op.offline) return deny('no_offline_evidence');
  return { allowed: true };
}

/** SC-004: the offline-enabled route set equals the admitted offline operations exactly. */
export function nativeOfflineOperationIds(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): string[] {
  return profile.nativeOperations
    .filter((op) => op.offline && !op.effectfulProvider)
    .map((op) => op.catalogueOperationId)
    .sort();
}
