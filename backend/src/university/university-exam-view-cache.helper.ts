/**
 * FR-021 cached exam views. Only these read-only views may be cached, and only
 * under an enabled, versioned policy. Ceremonies below are connected-only by
 * specification and can never be cached or configured.
 */
export const CACHEABLE_VIEW_KEYS = ['exam_periods', 'exam_timetable'] as const;

export type CacheableViewKey = (typeof CACHEABLE_VIEW_KEYS)[number];

const CONNECTED_ONLY_CEREMONIES = [
  'registration_decisions',
  'publication',
  'authoritative_custody',
  'settlement',
  'accommodations',
] as const;

/**
 * Web portal session events that end custody of a cached exam view. On any of
 * these the portal must purge the cached views; nothing is queued for replay
 * and no submission is claimed (FR-021). Native clients are out of scope here.
 */
export const VIEW_PURGE_EVENTS = [
  'logout',
  'principal_switch',
  'revocation',
  'device_loss',
] as const;

export interface ViewCachePolicyRow {
  view_key: string;
  policy_version: number;
  cache_enabled: boolean;
  max_stale_seconds: number;
  max_exposure_seconds: number;
}

export interface ViewManifestEntry {
  view_key: CacheableViewKey;
  mode: 'cached' | 'connected_only';
  reason: 'POLICY_ENABLED' | 'NO_CACHE_POLICY' | 'CACHE_DISABLED';
  policy_version: number | null;
  max_stale_seconds: number | null;
  expires_at: string | null;
}

/**
 * Manifest bound to the principal and tenant that requested it. Each cached
 * view expires at issue time plus its exposure window; a view with no enabled
 * policy is connected-only, so nothing is cached by default.
 */
export function buildViewManifest(
  policies: ViewCachePolicyRow[],
  now: Date,
  principalId: string,
  tenantId: string,
) {
  const latest = new Map(policies.map((p) => [p.view_key, p]));
  const views: ViewManifestEntry[] = CACHEABLE_VIEW_KEYS.map((viewKey) => {
    const policy = latest.get(viewKey);
    if (!policy) {
      return {
        view_key: viewKey,
        mode: 'connected_only',
        reason: 'NO_CACHE_POLICY',
        policy_version: null,
        max_stale_seconds: null,
        expires_at: null,
      };
    }
    if (!policy.cache_enabled) {
      return {
        view_key: viewKey,
        mode: 'connected_only',
        reason: 'CACHE_DISABLED',
        policy_version: policy.policy_version,
        max_stale_seconds: null,
        expires_at: null,
      };
    }
    return {
      view_key: viewKey,
      mode: 'cached',
      reason: 'POLICY_ENABLED',
      policy_version: policy.policy_version,
      max_stale_seconds: policy.max_stale_seconds,
      expires_at: new Date(
        now.getTime() + policy.max_exposure_seconds * 1000,
      ).toISOString(),
    };
  });
  return {
    principal_id: principalId,
    tenant_id: tenantId,
    school_scope: 'tenant' as const,
    issued_at: now.toISOString(),
    views,
    connected_only: [...CONNECTED_ONLY_CEREMONIES],
    purge_on: [...VIEW_PURGE_EVENTS],
    uncached_first_load_offline: 'connected_path' as const,
  };
}
