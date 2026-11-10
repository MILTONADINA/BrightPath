/**
 * Marketing offline boundary (feature 27 FR-001, FR-002, US-27.1;
 * BP-MARKETING-OFFLINE-BOUNDARY-001).
 *
 * The marketing site may retain offline only versioned, content-addressed
 * public assets named in an approved manifest. Owner decision O-27-2: no
 * caching or intercepting service worker ships, so the approved manifest is
 * empty and no worker is registered. Repeat-visit savings come only from the
 * immutable HTTP cache headers on /_next/static (vercel.json).
 */

/** Approved content-addressed asset manifest. Empty under O-27-2. */
export const APPROVED_OFFLINE_ASSET_MANIFEST: readonly string[] = Object.freeze([]);

/** A marketing service worker may exist only when an approved manifest names assets. */
export function marketingServiceWorkerAllowed(
  manifest: readonly string[] = APPROVED_OFFLINE_ASSET_MANIFEST,
): boolean {
  return manifest.length > 0;
}

const CONTENT_HASH = /(?:^|[.\-_~])[0-9a-f]{8,}(?:[.\-_~]|$)/i;

export function isContentAddressedAssetPath(path: string): boolean {
  if (!path.startsWith('/') || path.includes('?') || path.includes('#')) return false;
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  return fileName.includes('.') && CONTENT_HASH.test(fileName);
}

export interface MarketingCacheCandidate {
  method: string;
  path: string;
  mode?: string;
  status: number;
  requestHeaders: Headers;
  responseHeaders: Headers;
}

export type MarketingCacheDecision =
  | { allowed: true }
  | { allowed: false; reason: string };

/**
 * FR-002: a response is cacheable only when it is a GET for an exact manifest
 * entry that is content-addressed, is not a navigation, and neither side
 * carries a credential, tenant marker or no-store/private directive. Matching
 * is exact, never by path prefix, so an incidental URL (redirect, deep link,
 * mis-routed path) can never be cached.
 */
export function marketingMayCache(
  candidate: MarketingCacheCandidate,
  manifest: readonly string[] = APPROVED_OFFLINE_ASSET_MANIFEST,
): MarketingCacheDecision {
  const deny = (reason: string): MarketingCacheDecision => ({ allowed: false, reason });
  if (candidate.method.toUpperCase() !== 'GET') return deny('non_get');
  if (candidate.mode === 'navigate') return deny('navigation');
  if (!manifest.includes(candidate.path)) return deny('not_in_manifest');
  if (!isContentAddressedAssetPath(candidate.path)) return deny('not_content_addressed');
  if (candidate.status !== 200) return deny('non_200');
  const req = candidate.requestHeaders;
  const res = candidate.responseHeaders;
  if (req.has('authorization') || req.has('cookie')) return deny('credentialed_request');
  if (res.has('set-cookie')) return deny('session_cookie');
  if (res.has('x-tenant-id')) return deny('tenant_data');
  const cacheControl = (res.get('cache-control') ?? '').toLowerCase();
  if (/(^|[,\s])(no-store|private)([,\s]|$)/.test(cacheControl)) return deny('no_store');
  const vary = (res.get('vary') ?? '').toLowerCase();
  if (vary.includes('authorization') || vary.includes('cookie')) return deny('credential_vary');
  return { allowed: true };
}
