import { useEffect, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/auth/supabase-client";
import { prodConsole } from "@/lib/production-logger";
import { isBffWebSessionMode } from "@/lib/bff/bff-mode";
import { bffPortalSession } from "@/lib/bff/bff-portal-session";
import { bffSession } from "@/lib/bff/bff-session-client";
import { flushClientSessionData } from "./auth-helpers";
import type { Profile, UserRole } from "./auth-types";
import type {
  UserDataLoadOptions,
  UserDataLoadResult,
} from "./useProfileManager";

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
    options?: UserDataLoadOptions,
  ) => Promise<UserDataLoadResult | undefined>;
}

/**
 * Manages the Supabase auth session lifecycle:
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
}: SessionManagerCallbacks) {
  // Auth state listener + initial session check
  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let activeUserId: string | null = null;
    let authRevision = 0;
    let flushChain = Promise.resolve();

    const acceptSession = (
      session: Session | null,
      event?: string,
    ): Promise<void> => {
      const nextUserId = session?.user.id ?? null;
      const identityChanged = nextUserId !== activeUserId;
      const hadIdentity = activeUserId !== null;
      const shouldClearIdentity = identityChanged || event === "SIGNED_OUT";
      // Supabase emits TOKEN_REFRESHED in the background and can emit SIGNED_IN
      // again when an already-authenticated tab regains focus. For the same
      // identity these are authority probes, not transitions by themselves.
      const isSameIdentityAuthorityProbe =
        nextUserId !== null &&
        nextUserId === activeUserId &&
        (event === "TOKEN_REFRESHED" || event === "SIGNED_IN");
      const authorityChanged =
        identityChanged || (event !== undefined && !isSameIdentityAuthorityProbe);

      if (authorityChanged) transitionAuthority();

      if (shouldClearIdentity) {
        resetAuthorityVersion();
        invalidateUserData();
        setProfile(null);
        setRoles([]);
        if (nextUserId) setIsLoading(true);
      } else if (nextUserId && event) {
        // Same identity, new token/event: keep rendered state, but fence any
        // older background load so the scheduled refresh remains latest-wins.
        invalidateUserData();
      }

      const shouldFlush =
        event === "SIGNED_OUT" || (identityChanged && hadIdentity);
      if (shouldFlush) {
        // Serialize rapid A -> B -> C transitions so an older purge can never
        // finish after C loads and erase C's fresh caches.
        flushChain = flushChain
          .catch(() => undefined)
          .then(() => flushClientSessionData());
      }

      activeUserId = nextUserId;
      setSession(session);
      setUser(session?.user ?? null);
      if (!nextUserId) setIsLoading(false);
      return flushChain;
    };

    const scheduleUserData = (
      session: Session,
      flushPromise: Promise<void>,
      revision: number,
      options: UserDataLoadOptions = {},
    ) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        void flushPromise
          .catch((error) => {
            prodConsole.error("[AuthContext] Failed to flush prior session:", error);
          })
          .then(() => {
            if (
              !isMounted ||
              authRevision !== revision ||
              activeUserId !== session.user.id
            ) return;
            return fetchUserData(
              session.user.id,
              session.user.email,
              session.access_token,
              options,
            );
          })
          .catch((error) => {
            if (isMounted && authRevision === revision) {
              prodConsole.error("[AuthContext] Failed to fetch user data:", error);
              setIsLoading(false);
            }
          });
      }, 0);
    };

    // FR-004: in BFF mode identity comes from the cookie session through
    // NestJS, never from a browser-held provider session.
    if (isBffWebSessionMode()) {
      const accept = (
        principal: Parameters<typeof bffPortalSession>[0] | null,
        event?: string,
        options: UserDataLoadOptions = {},
      ) => {
        if (!isMounted) return;
        const revision = ++authRevision;
        const session = principal ? bffPortalSession(principal) : null;
        const flushPromise = acceptSession(session, event);
        if (session) scheduleUserData(session, flushPromise, revision, options);
      };
      const unsubscribe = bffSession.subscribe((event, principal) =>
        accept(principal, event, { bypassRolesCache: true }),
      );
      bffSession
        .loadStatus()
        .then((status) => {
          if (authRevision === 0) accept(status.principal);
        })
        .catch(() => {
          if (isMounted && authRevision === 0) accept(null);
        });
      return () => {
        isMounted = false;
        unsubscribe();
        if (timeoutId) clearTimeout(timeoutId);
      };
    }

    // Set up auth state listener FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      const revision = ++authRevision;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      // A fresh sign-in (incl. a different user on a shared device) must NOT
      // reuse any prior user's cached roles — sweep the authContext_roles_*
      // caches so roles are re-fetched with the new session token. This
      // prevents cross-user role-cache poisoning (e.g. a teacher inheriting an
      // admin's cached roles and landing on the admin dashboard).
      const isSameIdentityAuthorityProbe =
        session?.user.id === activeUserId &&
        (event === "TOKEN_REFRESHED" || event === "SIGNED_IN");
      if (event === "SIGNED_IN" && !isSameIdentityAuthorityProbe) {
        try {
          for (let i = sessionStorage.length - 1; i >= 0; i--) {
            const k = sessionStorage.key(i);
            if (k?.startsWith("authContext_roles_")) {
              sessionStorage.removeItem(k);
            }
          }
        } catch {
          /* sessionStorage unavailable — non-fatal */
        }
      }

      // Clear identity state synchronously. Async storage/cache cleanup runs
      // before the next identity's profile request, outside this callback.
      const flushPromise = acceptSession(session, event);

      // Defer Supabase calls with setTimeout to prevent blocking auth refresh
      if (session?.user) {
        scheduleUserData(session, flushPromise, revision, {
          bypassRolesCache: event !== undefined,
          compareAuthority: isSameIdentityAuthorityProbe,
        });
      }
    });

    // THEN check for existing session
    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (error) throw error;
        // Any auth event observed after getSession started is newer than this
        // initial snapshot and must win.
        if (!isMounted || authRevision !== 0) return;

        const flushPromise = acceptSession(session);
        if (session?.user) {
          scheduleUserData(session, flushPromise, 0);
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        prodConsole.error("Error getting session:", error);
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [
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
