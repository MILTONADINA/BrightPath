/**
 * Feature 41 FR-009: React access to the caller's capability projection.
 *
 * Works with or without <CapabilityProjectionProvider>. Both read one shared
 * in-memory store, so many consumers cause one request per context. The
 * provider (mounted at the app root by the integrator, see wiring.md) lets
 * the shell pass an explicit context key that includes the active school;
 * without it the key is the signed-in user plus tenant from AuthContext.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import type { CapabilityProjection } from './capabilityProjection.types';
import { fetchCapabilityProjection, type ProjectionHttp } from './capabilityProjectionClient';
import {
  PROJECTION_MAX_AGE_MS,
  PROJECTION_REFRESH_AFTER_MS,
  ensureProjection,
  retryGapFor,
  readProjection,
  snapshotProjection,
  subscribeProjection,
} from './capabilityProjectionStore';

const ProjectionKeyContext = createContext<string | null | undefined>(undefined);

export interface CapabilityProjectionProviderProps {
  /**
   * Server-authorized context: principal + tenant + leaf school. A change
   * purges and re-fetches before anything renders. null = signed out.
   */
  contextKey: string | null;
  children: ReactNode;
}

export function CapabilityProjectionProvider({ contextKey, children }: CapabilityProjectionProviderProps) {
  return <ProjectionKeyContext.Provider value={contextKey}>{children}</ProjectionKeyContext.Provider>;
}

/**
 * Fallback key when no provider is mounted. A platform operator carries no
 * tenant (its live grant is PLATFORM scope), and GET /me/capabilities answers
 * its PLATFORM-scope projection, so the key names the platform scope instead
 * of refusing to fetch: without this the operator's projection stayed
 * `no_context` and its own list A pages refused it.
 */
function useFallbackKey(): string | null {
  const { profile } = useAuth();
  const id = profile?.id ?? null;
  if (!id) return null;
  return `${id}:${profile?.tenant_id ?? 'platform'}`;
}

const http: ProjectionHttp = {
  get: (url, config) => backendApi.get(url, config),
};

/**
 * The projection as it must be rendered now (stale and absent fail closed).
 * `fetch = false` only reads the shared store (no request, no purge), for
 * consumers that need the projection solely in some states.
 */
export function useCapabilityProjection(fetch = true): CapabilityProjection {
  const provided = useContext(ProjectionKeyContext);
  const fallback = useFallbackKey();
  const key = provided === undefined ? fallback : provided;
  const stored = useSyncExternalStore(
    subscribeProjection,
    () => snapshotProjection(key),
    () => snapshotProjection(key),
  );
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (fetch) ensureProjection(key, () => fetchCapabilityProjection(http));
  }, [fetch, key, stored, tick]);

  // Wake at the refresh point (re-fetch ahead of the bound), then at the
  // bound itself (fail closed if the refresh has not landed), and after a
  // failed read's retry gap. No per-render or per-route polling.
  useEffect(() => {
    if (!stored || stored.status === 'loading') return undefined;
    const now = Date.now();
    let due: number;
    if (stored.status === 'ready') {
      const refreshAt = stored.fetchedAtMs + PROJECTION_REFRESH_AFTER_MS;
      const staleAt = stored.fetchedAtMs + PROJECTION_MAX_AGE_MS + 1;
      if (now < refreshAt) due = refreshAt;
      else if (now < staleAt) due = staleAt;
      else return undefined;
    } else {
      due = stored.atMs + retryGapFor(stored);
    }
    const timer = setTimeout(() => setTick((t) => t + 1), Math.max(0, due - now));
    return () => clearTimeout(timer);
  }, [stored, tick]);

  // `tick` participates so a timer re-evaluates staleness.
  return useMemo(() => readProjection(key), [key, stored, tick]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Is one catalogue operation admitted right now? Fails closed. */
export function useIsOperationAdmitted(operationId: string | null | undefined): boolean {
  const projection = useCapabilityProjection();
  if (!operationId) return false;
  return projection.status === 'ready' && projection.admitted.has(operationId);
}
