/**
 * Offline-boundary policy for every delivery surface (feature 27,
 * BPA-OFFLINE-BOUNDARIES; BLUEPRINT.md 11.1, BP-CAND-0304..0307).
 *
 * Pure functions only: no I/O, no clock, no environment. A surface may retain
 * offline exactly what its admitted boundary names and nothing else. The
 * compiled FIRST_SCHOOL_PORTAL_V1 boundary retains nothing on any surface
 * (profile section 6, LB-18, O-27-2): no marketing asset manifest, no portal
 * custody approval, PWA mode off, no admitted native operation.
 *
 * Journey-level rules (PWA partitions, native admission) live in
 * graph-offline-boundaries-journeys.helper.ts.
 */

export const OFFLINE_SURFACES = [
  'marketing',
  'portal',
  'pwa',
  'native',
] as const;
export type OfflineSurface = (typeof OFFLINE_SURFACES)[number];

/** Portal: one reviewed approval that one workflow may hold one data class locally. */
export interface PortalCustodyApproval {
  readonly workflowId: string;
  readonly dataClass: string;
  readonly kind: 'read_projection' | 'retained_draft';
  readonly maxAgeHours: number;
}

/** PWA: one admitted journey with its own stores and declared types. */
export interface PwaJourneyPartition {
  readonly journeyId: string;
  readonly stores: readonly string[];
  readonly projectionTypes: readonly string[];
  readonly intentTypes: readonly string[];
  /** Exact same-origin resource paths this journey may hold in Cache Storage. */
  readonly cacheResources: readonly string[];
  readonly retentionRule: string;
  readonly purgeRule: string;
}

/** Native: one catalogue operation with exact profile evidence. */
export interface NativeAdmittedOperation {
  readonly catalogueOperationId: string;
  /** True only when the profile proves this operation offline. */
  readonly offline: boolean;
  /** Effectful provider operations (payment settlement): never queued. */
  readonly effectfulProvider: boolean;
}

export interface OfflineBoundaryProfile {
  readonly profileId: string;
  readonly pwaMode: 'off' | 'on';
  readonly marketingAssetManifest: readonly string[];
  readonly portalCustodyApprovals: readonly PortalCustodyApproval[];
  readonly pwaJourneys: readonly PwaJourneyPartition[];
  readonly nativeOperations: readonly NativeAdmittedOperation[];
}

/**
 * FIRST_SCHOOL_PORTAL_V1: the offline-capable portion of every enabled journey
 * is none. Changing any list here is a release-profile change that needs its
 * own profile row, review and receipt; it is never a code-only edit.
 */
export const FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY: OfflineBoundaryProfile =
  Object.freeze({
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    pwaMode: 'off',
    marketingAssetManifest: Object.freeze([]),
    portalCustodyApprovals: Object.freeze([]),
    pwaJourneys: Object.freeze([]),
    nativeOperations: Object.freeze([]),
  });

export type BoundaryDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: string };

const ALLOW: BoundaryDecision = Object.freeze({ allowed: true });
const deny = (reason: string): BoundaryDecision => ({ allowed: false, reason });

export interface HeaderBag {
  readonly [name: string]: string | readonly string[] | undefined;
}

function header(bag: HeaderBag, name: string): string {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(bag)) {
    if (key.toLowerCase() !== wanted || value === undefined) continue;
    return Array.isArray(value) ? value.join(', ') : String(value);
  }
  return '';
}

/** A content-addressed asset carries a hex digest of at least 8 characters in its file name. */
const CONTENT_HASH = /(?:^|[.\-_~])[0-9a-f]{8,}(?:[.\-_~]|$)/i;

export function isContentAddressedAssetPath(path: string): boolean {
  if (!path.startsWith('/') || path.includes('?') || path.includes('#')) {
    return false;
  }
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  return fileName.includes('.') && CONTENT_HASH.test(fileName);
}

export interface MarketingCacheCandidate {
  readonly method: string;
  readonly path: string;
  readonly mode?: string;
  readonly requestHeaders: HeaderBag;
  readonly status: number;
  readonly responseHeaders: HeaderBag;
}

/**
 * FR-001 / FR-002: a marketing cache may hold a response only when it is a GET
 * for an exact manifest entry that is content-addressed, is not a navigation,
 * and neither the request nor the response carries a credential, tenant
 * marker or a no-store/private directive. Prefix matching is never used.
 */
export function mayMarketingCache(
  candidate: MarketingCacheCandidate,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): BoundaryDecision {
  if (candidate.method.toUpperCase() !== 'GET') return deny('non_get');
  if (candidate.mode === 'navigate') return deny('navigation');
  if (!profile.marketingAssetManifest.includes(candidate.path)) {
    return deny('not_in_manifest');
  }
  if (!isContentAddressedAssetPath(candidate.path)) {
    return deny('not_content_addressed');
  }
  if (candidate.status !== 200) return deny('non_200');
  const req = candidate.requestHeaders;
  const res = candidate.responseHeaders;
  if (header(req, 'authorization') || header(req, 'cookie')) {
    return deny('credentialed_request');
  }
  if (header(res, 'set-cookie')) return deny('session_cookie');
  if (header(res, 'x-tenant-id')) return deny('tenant_data');
  const cacheControl = header(res, 'cache-control').toLowerCase();
  if (/(^|[,\s])(no-store|private)([,\s]|$)/.test(cacheControl)) {
    return deny('no_store');
  }
  const vary = header(res, 'vary').toLowerCase();
  if (vary.includes('authorization') || vary.includes('cookie')) {
    return deny('credential_vary');
  }
  return ALLOW;
}

/** Marketing ships a worker only when an approved asset manifest exists (O-27-2: none in V1). */
export function marketingWorkerAllowed(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): boolean {
  return profile.marketingAssetManifest.length > 0;
}

export interface PortalStoreScope {
  readonly principalId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly workflowId: string;
}

/**
 * FR-006 / FR-007: business data may be persisted on a portal device only for
 * an approved (workflow, data class) pair and only when the store is bound to
 * one principal, tenant and leaf school. Absence of an approval means no
 * local storage; there is no wildcard.
 */
export function mayPortalPersist(
  scope: PortalStoreScope,
  dataClass: string,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): BoundaryDecision {
  if (!scope.principalId || !scope.tenantId || !scope.organizationId) {
    return deny('unbound_scope');
  }
  const approval = profile.portalCustodyApprovals.find(
    (a) => a.workflowId === scope.workflowId && a.dataClass === dataClass,
  );
  return approval ? ALLOW : deny('no_custody_approval');
}

/** One store key per principal, tenant, leaf school and journey (Data Ownership: Store key). */
export function portalStoreKey(scope: PortalStoreScope): string {
  return [
    'bp-custody',
    scope.workflowId,
    scope.principalId,
    scope.tenantId,
    scope.organizationId,
  ]
    .map(encodeURIComponent)
    .join(':');
}

/**
 * FR-007 / FR-008: a portal draft is never replayed. Submission is a new online
 * action through the BFF with a fresh intent id; the portal keeps no queue.
 */
export function portalReplayAllowed(): false {
  return false;
}
