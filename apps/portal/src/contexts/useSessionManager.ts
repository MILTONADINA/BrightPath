import { useEffect, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/auth/supabase-client";
import { prodConsole } from "@/lib/production-logger";
import { flushClientSessionData } from "./auth-helpers";
import type { Profile, UserRole } from "./auth-types";

interface SessionManagerCallbacks {
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  setIsLoading: (loading: boolean) => void;
  invalidateUserData: () => void;
  fetchUserData: (userId: string, userEmail?: string, accessToken?: string) => Promise<void>;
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

      if (shouldClearIdentity) {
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
      if (event === "SIGNED_IN") {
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
        scheduleUserData(session, flushPromise, revision);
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
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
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
