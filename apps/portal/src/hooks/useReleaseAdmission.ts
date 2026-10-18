/**
 * INV-AUTHZ-034 — the portal's view of what the active release profile admits.
 *
 * `useReleaseAdmission` is chosen once, when this module loads. With profile-
 * driven navigation off (the default) it is an inert function that calls no
 * hook and returns one frozen "inactive" object, so every consumer behaves
 * exactly as it did before release discovery existed and needs no provider.
 * With the build flag on it reads server discovery for the signed-in user.
 *
 * The live admission fails closed: nothing is admitted until discovery has
 * produced an operation list, and a refusal, a no-profile answer or a failed
 * read each admit nothing. They differ only in what the UI may say about it:
 * `nothing` is a statement about the release, `error` is a statement about our
 * failure to find out and is always retryable (INV-TRUTH-001).
 */
import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import type { ReleaseDiscoveryResult } from '@/lib/api/release-discovery';
import type { ReleaseAdmissionStatus } from '@/lib/release/release-admission-status';
import { isReleaseDiscoveryEnabled } from '@/lib/release/release-flag';
import {
  RELEASE_MODULES,
  RELEASE_SHELL_ROUTES,
  type ReleaseModule,
} from '@/lib/release/release-modules';
import { subscribeToReleaseRefusal } from '@/lib/release/release-refusal';
import {
  evaluateReleaseRoute,
  isReleaseShellRoute,
} from '@/lib/release/release-route-policy';

export const RELEASE_DISCOVERY_QUERY_KEY = 'release-discovery';

/** Do not refetch discovery more than once per window because of refusals. */
const REFUSAL_REFETCH_WINDOW_MS = 30_000;

// Loaded on demand, once, so a build or test that never enables discovery
// never pulls the API client in through this hook, and concurrent fetches share
// one import.
let discoveryClient: Promise<typeof import('@/lib/api/release-discovery')> | null = null;
const loadDiscoveryClient = () => {
  // A failed chunk load must not be remembered: the next read tries again.
  discoveryClient ??= import('@/lib/api/release-discovery').catch((error: unknown) => {
    discoveryClient = null;
    throw error;
  });
  return discoveryClient;
};

interface RefusalWatch {
  users: number;
  lastRefetch: number;
  stop: () => void;
}
const refusalWatches = new Map<QueryClient, RefusalWatch>();

/**
 * One refusal listener and one throttle per query client, however many
 * components use the hook. Per-hook listeners would each invalidate the same
 * query, so the "once per window" limit would not hold and concurrent
 * refetches would cancel one another.
 */
function watchReleaseRefusals(client: QueryClient): () => void {
  let watch = refusalWatches.get(client);
  if (!watch) {
    const created: RefusalWatch = { users: 0, lastRefetch: 0, stop: () => undefined };
    created.stop = subscribeToReleaseRefusal(() => {
      const now = Date.now();
      if (now - created.lastRefetch < REFUSAL_REFETCH_WINDOW_MS) return;
      created.lastRefetch = now;
      void client.invalidateQueries({ queryKey: [RELEASE_DISCOVERY_QUERY_KEY] });
    });
    refusalWatches.set(client, created);
    watch = created;
  }
  const active = watch;
  active.users += 1;
  return () => {
    active.users -= 1;
    if (active.users === 0) {
      active.stop();
      refusalWatches.delete(client);
    }
  };
}

export type { ReleaseAdmissionStatus };

export interface ReleaseAdmission {
  /** True when this build uses profile-driven navigation. */
  readonly active: boolean;
  readonly status: ReleaseAdmissionStatus;
  /** Why nothing is available, when `status` is `nothing`. */
  readonly reason?: 'RELEASE_AUTHORITY_UNAVAILABLE' | 'NO_PROFILE_SELECTED';
  /** Whether a route may be shown or entered. Fails closed. */
  admits(path: string): boolean;
  /** Whether one operation is enabled, for hiding a single action. */
  admitsOperation(operationId: string): boolean;
  refetch(): void;
}

const noop = () => undefined;

export const INACTIVE_RELEASE_ADMISSION: ReleaseAdmission = Object.freeze({
  active: false,
  status: 'inactive',
  admits: () => true,
  admitsOperation: () => true,
  refetch: noop,
});

export function buildReleaseAdmission(input: {
  status: Exclude<ReleaseAdmissionStatus, 'inactive'>;
  result?: ReleaseDiscoveryResult;
  refetch?: () => void;
  modules?: readonly ReleaseModule[];
  shellRoutes?: readonly string[];
}): ReleaseAdmission {
  const modules = input.modules ?? RELEASE_MODULES;
  const shellRoutes = input.shellRoutes ?? RELEASE_SHELL_ROUTES;
  const operations =
    input.status === 'ready' && input.result?.kind === 'PROFILE_SELECTED'
      ? input.result.operations
      : null;
  const reason =
    input.status !== 'nothing'
      ? undefined
      : input.result?.kind === 'NO_PROFILE_SELECTED'
        ? 'NO_PROFILE_SELECTED'
        : 'RELEASE_AUTHORITY_UNAVAILABLE';
  return {
    active: true,
    status: input.status,
    reason,
    admits: (path) =>
      isReleaseShellRoute(path, shellRoutes) ||
      (operations !== null &&
        evaluateReleaseRoute(path, operations, modules, shellRoutes).admitted),
    admitsOperation: (operationId) => operations?.has(operationId) === true,
    refetch: input.refetch ?? noop,
  };
}

/** What a route guard should do for one path. */
export type RouteRelease =
  | { readonly kind: 'inactive' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'allowed' }
  | { readonly kind: 'denied'; readonly reason: 'NOT_ADMITTED' | 'NOTHING_AVAILABLE' }
  | { readonly kind: 'error'; readonly retry: () => void };

export function routeRelease(admission: ReleaseAdmission, path: string): RouteRelease {
  if (!admission.active) return { kind: 'inactive' };
  // No signed-in user means there is no principal to project for; the
  // authentication guards decide what an anonymous visitor sees. Blocking here
  // would hide the sign-in redirect behind a spinner.
  if (admission.status === 'idle') return { kind: 'allowed' };
  if (admission.admits(path)) return { kind: 'allowed' };
  switch (admission.status) {
    case 'loading':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error', retry: admission.refetch };
    case 'nothing':
      return { kind: 'denied', reason: 'NOTHING_AVAILABLE' };
    default:
      return { kind: 'denied', reason: 'NOT_ADMITTED' };
  }
}

export function useLiveReleaseAdmission(): ReleaseAdmission {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: [RELEASE_DISCOVERY_QUERY_KEY, userId],
    queryFn: async () => (await loadDiscoveryClient()).fetchReleaseDiscovery(),
    enabled: userId !== null,
    staleTime: 60_000,
    refetchOnMount: true,
    // A failed read is retried by the user, by focus or by the interval, never
    // by another component mounting: the error state mounts navigation, whose
    // observers would otherwise restart the read and flip the page between
    // "checking" and "could not check" forever.
    retryOnMount: false,
    refetchOnWindowFocus: true,
    refetchInterval: 5 * 60_000,
    retry: 1,
    retryDelay: 500,
  });

  // A call refused by the release means this projection may be stale
  // (UX-NAV-AC-001): refetch it, but never more than once per window.
  useEffect(
    () => (userId === null ? undefined : watchReleaseRefusals(queryClient)),
    [userId, queryClient],
  );

  const { data, isError, refetch } = query;
  return useMemo(() => {
    const retry = () => {
      void refetch();
    };
    if (userId === null) return buildReleaseAdmission({ status: 'idle', refetch: retry });
    if (data) {
      return buildReleaseAdmission({
        status: data.kind === 'PROFILE_SELECTED' ? 'ready' : 'nothing',
        result: data,
        refetch: retry,
      });
    }
    return buildReleaseAdmission({ status: isError ? 'error' : 'loading', refetch: retry });
  }, [userId, data, isError, refetch]);
}

function useInertReleaseAdmission(): ReleaseAdmission {
  return INACTIVE_RELEASE_ADMISSION;
}

export const useReleaseAdmission: () => ReleaseAdmission = isReleaseDiscoveryEnabled()
  ? useLiveReleaseAdmission
  : useInertReleaseAdmission;

/** The guard decision for one path; inert (no hooks) when the flag is off. */
export function useRouteRelease(path: string): RouteRelease {
  return routeRelease(useReleaseAdmission(), path);
}
