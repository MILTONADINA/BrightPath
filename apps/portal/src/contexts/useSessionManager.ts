import { useEffect, useCallback } from 'react';
import { browserPurge } from '@/lib/auth/durable-auth-storage';
import type { User, Session } from '@supabase/supabase-js';
import { prodConsole } from '@/lib/production-logger';
import {
  onWebSessionChange,
  webSessionStatus,
  type WebSessionPrincipal,
} from '@/lib/api/auth/web-session';
import { principalToUser } from './web-session-user';
import { flushClientSessionData } from './auth-helpers';
import { resetUserDataReads } from '@/lib/auth/user-data-reads';
import { useForcedLeave } from '@/hooks/useUnsavedInputGuard';
import type { Profile, UserRole } from './auth-types';
import type { UserDataLoadOptions, UserDataLoadResult } from './useProfileManager';

interface SessionManagerCallbacks {
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  setIsLoading: (loading: boolean) => void;
  invalidateUserData: () => void;
  resetAuthorityVersion: () => void;
  transitionAuthority: () => void;
  fetchUserData: (
    userId: string,
    userEmail?: string,
    accessToken?: string,
    options?: UserDataLoadOptions
  ) => Promise<UserDataLoadResult | undefined>;
  /** FR-005: false in BFF mode, where this provider-session listener must not run. */
  enabled?: boolean;
}

/**
 * Manages the BFF web-session lifecycle (FR-011, ADR-005). The browser holds
 * no provider session; `session` is always null and `user` is derived from
 * the BFF principal:
 * - Listens for auth state changes
 * - Loads existing session on mount
 * - Triggers user data fetch on session availability
 * - Safety timeout to prevent infinite loading
 */
export function useSessionManager({
  setUser,
  setSession,
  setProfile,
  setRoles,
  setIsLoading,
  invalidateUserData,
  resetAuthorityVersion,
  transitionAuthority,
  fetchUserData,
  enabled = true,
}: SessionManagerCallbacks) {
  const forceLeave = useForcedLeave();
  // Auth state listener + initial session check
  useEffect(() => {
    if (!enabled) return;
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let activeUserId: string | null = null;
    let authRevision = 0;
    let flushChain = Promise.resolve();

    const acceptSession = (
      principal: WebSessionPrincipal | null,
      event?: string
    ): Promise<void> => {
      const nextUserId = principal?.userId ?? null;
      const identityChanged = nextUserId !== activeUserId;
      const hadIdentity = activeUserId !== null;
      const shouldClearIdentity = identityChanged || event === 'SIGNED_OUT';
      // REFRESHED (handle rotation) or a repeated SIGNED_IN for the same
      // identity is an authority probe, not a transition by itself.
      const isSameIdentityAuthorityProbe =
        nextUserId !== null &&
        nextUserId === activeUserId &&
        (event === 'REFRESHED' || event === 'SIGNED_IN');
      // Every signed-out status probe (e.g. a business read's CSRF lookup
      // answering 401) re-notifies SIGNED_OUT. Signed-out to signed-out holds
      // no authority to fence; bumping the epoch would remount the tree and
      // wipe what the user is typing on /auth before their sign-in is sent.
      const isRepeatedSignOut = nextUserId === null && activeUserId === null;
      const authorityChanged =
        !isRepeatedSignOut &&
        (identityChanged || (event !== undefined && !isSameIdentityAuthorityProbe));

      const applySession = () => {
        if (authorityChanged) transitionAuthority();

        if (shouldClearIdentity) {
          resetAuthorityVersion();
          invalidateUserData();
          resetUserDataReads();
          setProfile(null);
          setRoles([]);
          if (nextUserId) setIsLoading(true);
        } else if (nextUserId && event) {
          // Same identity, new token/event: keep rendered state, but fence any
          // older background load so the scheduled refresh remains latest-wins.
          invalidateUserData();
        }

        const shouldFlush = event === 'SIGNED_OUT' || (identityChanged && hadIdentity);
        if (shouldFlush) {
          // Serialize rapid A -> B -> C transitions so an older purge can never
          // finish after C loads and erase C's fresh caches.
          flushChain = flushChain.catch(() => undefined).then(() => flushClientSessionData());
        }

        activeUserId = nextUserId;
        setSession(null);
        setUser(principal ? principalToUser(principal) : null);
        if (!nextUserId) setIsLoading(false);
        return flushChain;
      };
      // Disclose before any epoch/profile/user update can unmount authored fields.
      // The action starts synchronously; security teardown never waits for consent.
      return authorityChanged && hadIdentity ? forceLeave(applySession) : applySession();
    };

    const scheduleUserData = (
      principal: WebSessionPrincipal,
      flushPromise: Promise<void>,
      revision: number,
      options: UserDataLoadOptions = {}
    ) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        void flushPromise
          .catch((error) => {
            prodConsole.error('[AuthContext] Failed to flush prior session:', error);
          })
          .then(() => {
            if (!isMounted || authRevision !== revision || activeUserId !== principal.userId)
              return;
            // No access token: profile/roles load through the cookie.
            return fetchUserData(principal.userId, undefined, undefined, options);
          })
          .catch((error) => {
            if (isMounted && authRevision === revision) {
              prodConsole.error('[AuthContext] Failed to fetch user data:', error);
              setIsLoading(false);
            }
          });
      }, 0);
    };

    // Buffer listener events until the initial status call settles. That call
    // emits its own SIGNED_IN/SIGNED_OUT; a live event that arrived first must
    // win, and a late status snapshot must not overwrite it.
    let initialPending = true;
    const buffered: Array<[string, WebSessionPrincipal | null]> = [];

    const applyEvent = (event: string, principal: WebSessionPrincipal | null) => {
      if (!isMounted) return;
      const revision = ++authRevision;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      const isSameIdentityAuthorityProbe =
        principal?.userId === activeUserId && (event === 'REFRESHED' || event === 'SIGNED_IN');
      if (event === 'SIGNED_IN' && !isSameIdentityAuthorityProbe) {
        try {
          browserPurge.roles();
        } catch {
          /* sessionStorage unavailable — non-fatal */
        }
      }
      const flushPromise = acceptSession(principal, event);
      if (principal) {
        scheduleUserData(principal, flushPromise, revision, {
          bypassRolesCache: true,
          compareAuthority: isSameIdentityAuthorityProbe,
        });
      }
    };

    const dropStatusEcho = (principal: WebSessionPrincipal | null) => {
      const last = buffered[buffered.length - 1];
      if (!last) return;
      if (
        principal &&
        last[1]?.userId === principal.userId &&
        (last[0] === 'SIGNED_IN' || last[0] === 'REFRESHED')
      ) {
        buffered.pop();
      } else if (!principal && last[0] === 'SIGNED_OUT' && last[1] === null) {
        buffered.pop();
      }
    };

    const flushBuffered = (principal: WebSessionPrincipal | null) => {
      initialPending = false;
      dropStatusEcho(principal);
      if (buffered.length === 0) {
        if (!principal) {
          acceptSession(null).catch((error: unknown) => {
            prodConsole.error('[AuthContext] Failed to flush prior session:', error);
          });
          return;
        }
        applyEvent('SIGNED_IN', principal);
        return;
      }
      const queued = buffered.splice(0);
      for (const [event, next] of queued) applyEvent(event, next);
    };

    const unsubscribe = onWebSessionChange((event, principal) => {
      if (!isMounted) return;
      if (initialPending) {
        buffered.push([event, principal]);
        return;
      }
      applyEvent(event, principal);
    });

    webSessionStatus()
      .then((principal) => {
        if (!isMounted) return;
        flushBuffered(principal);
      })
      .catch((error) => {
        if (!isMounted) return;
        initialPending = false;
        const queued = buffered.splice(0);
        if (queued.length > 0) {
          for (const [event, next] of queued) applyEvent(event, next);
          return;
        }
        prodConsole.error('Error restoring web session:', error);
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
      unsubscribe();
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [
    enabled,
    forceLeave,
    fetchUserData,
    invalidateUserData,
    resetAuthorityVersion,
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
    transitionAuthority,
  ]);

  // CRITICAL FIX: Safety timeout to prevent infinite loading state
  // If isLoading stays true for more than 8 seconds, force resolve it
  const createSafetyTimeout = useCallback(
    (isLoading: boolean) => {
      if (!isLoading) return undefined;

      const fallbackTimeoutId = setTimeout(() => {
        prodConsole.warn('[AuthContext] Safety timeout reached (8s), forcing isLoading to false');
        setIsLoading(false);
      }, 8000);

      return () => clearTimeout(fallbackTimeoutId);
    },
    [setIsLoading]
  );

  return { createSafetyTimeout };
}
