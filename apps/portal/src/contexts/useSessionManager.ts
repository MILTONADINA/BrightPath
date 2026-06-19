import { useEffect, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";
import { flushClientSessionData } from "./auth-helpers";

interface SessionManagerCallbacks {
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setIsLoading: (loading: boolean) => void;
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
  setIsLoading,
  fetchUserData,
}: SessionManagerCallbacks) {
  // Auth state listener + initial session check
  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    // Set up auth state listener FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;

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

      // EVERY sign-out vector — forced (suspended/archived), server token
      // revocation, cross-tab — must flush client-side session data, not just
      // the UI logout button (audit F-026/F-074).
      if (event === "SIGNED_OUT") {
        void flushClientSessionData();
      }

      // Only synchronous state updates here to prevent deadlock
      setSession(session);
      setUser(session?.user ?? null);

      // Defer Supabase calls with setTimeout to prevent blocking auth refresh
      if (session?.user) {
        timeoutId = setTimeout(() => {
          if (isMounted) {
            // Pass email explicitly to avoid stale closure issues
            fetchUserData(session.user.id, session.user.email, session.access_token).catch((error) => {
              if (isMounted) {
                prodConsole.error(
                  "[AuthContext] Failed to fetch user data:",
                  error
                );
              }
            });
          }
        }, 0);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    // THEN check for existing session
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!isMounted) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          fetchUserData(session.user.id, session.user.email, session.access_token).catch((error) => {
            if (isMounted) {
              prodConsole.error(
                "[AuthContext] Failed to fetch user data:",
                error
              );
              setIsLoading(false);
            }
          });
        } else {
          setIsLoading(false);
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
  }, [fetchUserData, setUser, setSession, setIsLoading]);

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
