import { useCallback, useEffect } from "react";
import { prodConsole } from "@/lib/production-logger";
import { getWebSessionStore } from "@/lib/auth/web-session/store";
import { webSessionUser } from "@/lib/auth/web-session/user";
import { flushClientSessionData } from "./auth-helpers";
import type { SessionManagerCallbacks } from "./useSessionManager";

/**
 * INV-SEC-028 counterpart of useSessionManager: identity comes from the
 * web-session store (GET current, refresh, peer notices), never from a
 * browser Supabase session. A principal change runs the same authority
 * transition and client-data flush as a provider identity change.
 */
export function useWebSessionManager({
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
  useEffect(() => {
    const store = getWebSessionStore();
    let isMounted = true;
    let activeUserId: string | null = null;
    let flushChain = Promise.resolve();

    const apply = () => {
      const { status, principal } = store.snapshot();
      if (status === "unknown") return;
      const nextUserId = status === "signed-in" && principal ? principal.userId : null;
      if (nextUserId !== null && nextUserId === activeUserId) return;
      const hadIdentity = activeUserId !== null;
      transitionAuthority();
      resetAuthorityVersion();
      invalidateUserData();
      setProfile(null);
      setRoles([]);
      if (hadIdentity) {
        flushChain = flushChain
          .catch(() => undefined)
          .then(() => flushClientSessionData());
      }
      activeUserId = nextUserId;
      setSession(null);
      if (!principal || nextUserId === null) {
        setUser(null);
        setIsLoading(false);
        return;
      }
      setUser(webSessionUser(principal));
      setIsLoading(true);
      void flushChain
        .catch(() => undefined)
        .then(() => {
          if (!isMounted || activeUserId !== nextUserId) return;
          return fetchUserData(nextUserId, principal.email ?? undefined, undefined, {
            bypassRolesCache: true,
          });
        })
        .catch((error) => {
          if (!isMounted) return;
          prodConsole.error("[AuthContext] Failed to fetch user data:", error);
          setIsLoading(false);
        });
    };

    const unsubscribe = store.subscribe(() => {
      if (isMounted) apply();
    });
    store
      .bootstrap()
      .then(() => {
        if (isMounted) apply();
      })
      .catch((error) => {
        if (!isMounted) return;
        prodConsole.error("[AuthContext] Web session bootstrap failed:", error);
        setIsLoading(false);
      });
    return () => {
      isMounted = false;
      unsubscribe();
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

  const createSafetyTimeout = useCallback(
    (isLoading: boolean) => {
      if (!isLoading) return undefined;
      const fallbackTimeoutId = setTimeout(() => {
        prodConsole.warn("[AuthContext] Safety timeout reached (8s), forcing isLoading to false");
        setIsLoading(false);
      }, 8000);
      return () => clearTimeout(fallbackTimeoutId);
    },
    [setIsLoading],
  );

  return { createSafetyTimeout };
}
