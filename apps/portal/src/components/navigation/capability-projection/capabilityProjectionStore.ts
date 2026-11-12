/**
 * Feature 41 FR-009: in-memory, context-keyed projection store.
 *
 * - One entry, keyed to the principal and tenant context. A context switch
 *   purges the previous projection BEFORE anything renders for the new key:
 *   a reader asking for a different key sees `loading`, never the old set.
 * - One in-flight request per key; a response for a superseded key is
 *   discarded.
 * - Memory only: the projection is not signed, so it is never persisted.
 * - A ready projection is refreshed ahead of its bound (after
 *   PROJECTION_REFRESH_AFTER_MS) while the still-fresh set keeps serving, so
 *   consumers do not blank or unmount at the bound on a healthy connection.
 *   Past PROJECTION_MAX_AGE_MS it reads as stale and fails closed; a failed
 *   refresh fails closed at once.
 * - A failed read is retried no sooner than PROJECTION_RETRY_AFTER_MS; a
 *   "release authority unavailable" answer only after the refresh interval,
 *   so nothing polls near the 60/min limit.
 */
import type { CapabilityProjection } from './capabilityProjection.types';
import { untrustedReadView } from './capabilityProjectionClient';

/**
 * Provisional (open question for feature 41 / LB-34): the spec says the
 * projection is "cacheable only as a signed bounded projection" but names no
 * bound. Five minutes keeps a revoked or narrowed capability from lingering.
 */
export const PROJECTION_MAX_AGE_MS = 5 * 60_000;
/** Provisional: refresh a ready projection this long after it was fetched. */
export const PROJECTION_REFRESH_AFTER_MS = 4 * 60_000;
/** Provisional minimum gap before a failed read is attempted again. */
export const PROJECTION_RETRY_AFTER_MS = 30_000;

/** When an unusable projection may be fetched again. */
export function retryGapFor(projection: CapabilityProjection): number {
  if (projection.status === 'unavailable' && projection.failure === 'release_unavailable') {
    return PROJECTION_REFRESH_AFTER_MS;
  }
  return PROJECTION_RETRY_AFTER_MS;
}

type Fetcher = () => Promise<CapabilityProjection>;

interface Entry {
  key: string;
  projection: CapabilityProjection;
  inFlight: Promise<void> | null;
}

let entry: Entry | null = null;
const listeners = new Set<() => void>();
const LOADING: CapabilityProjection = { status: 'loading' };

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribeProjection(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Is a ready projection past its bound? */
export function isProjectionStale(projection: CapabilityProjection, nowMs: number): boolean {
  return projection.status === 'ready' && nowMs - projection.fetchedAtMs > PROJECTION_MAX_AGE_MS;
}

/** The projection for `key` as it must be rendered at `nowMs` (stale fails closed). */
export function readProjection(key: string | null, nowMs: number = Date.now()): CapabilityProjection {
  if (!key) return { status: 'unavailable', failure: 'no_context', view: untrustedReadView(), atMs: nowMs };
  if (!entry || entry.key !== key) return LOADING;
  const { projection } = entry;
  if (isProjectionStale(projection, nowMs)) {
    return { status: 'unavailable', failure: 'stale', view: untrustedReadView(), atMs: nowMs };
  }
  return projection;
}

/** The raw stored snapshot (stable identity for useSyncExternalStore). */
export function snapshotProjection(key: string | null): CapabilityProjection | null {
  if (!key || !entry || entry.key !== key) return null;
  return entry.projection;
}

function needsFetch(key: string, nowMs: number): boolean {
  if (!entry || entry.key !== key) return true;
  if (entry.inFlight) return false;
  const p = entry.projection;
  if (p.status === 'loading') return true;
  if (p.status === 'ready') return nowMs - p.fetchedAtMs >= PROJECTION_REFRESH_AFTER_MS;
  return nowMs - p.atMs >= retryGapFor(p);
}

/**
 * Make sure a projection for `key` exists or is being fetched. Switching key
 * purges the old entry synchronously before the request starts.
 */
export function ensureProjection(key: string | null, fetcher: Fetcher, nowMs: number = Date.now()): void {
  if (!key) {
    if (entry) {
      entry = null;
      emit();
    }
    return;
  }
  if (!needsFetch(key, nowMs)) return;
  const switching = !entry || entry.key !== key;
  if (switching) entry = { key, projection: LOADING, inFlight: null };
  const current = entry as Entry;
  current.inFlight = fetcher()
    .then((projection) => {
      if (entry !== current) return; // superseded by a context switch or purge
      current.projection = projection;
    })
    .catch(() => {
      if (entry !== current) return;
      current.projection = {
        status: 'unavailable',
        failure: 'load_failed',
        view: untrustedReadView(),
        atMs: Date.now(),
      };
    })
    .finally(() => {
      if (entry === current) {
        current.inFlight = null;
        emit();
      }
    });
  if (switching) emit();
}

/** Drop every projection (sign-out, revocation, context switch). */
export function purgeProjection(): void {
  entry = null;
  emit();
}

/** Test-only reset. */
export function __resetProjectionStoreForTests(): void {
  entry = null;
  listeners.clear();
}
