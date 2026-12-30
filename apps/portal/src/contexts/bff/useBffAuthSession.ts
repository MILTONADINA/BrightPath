/**
 * FR-005: AuthContext's session lifecycle in BFF mode (ADR-005).
 *
 * Replaces useSessionManager when PORTAL_SESSION_MODE is `bff`. It talks to the
 * same-origin web-session endpoints only, never to supabase-js. The React
 * `session` stays null in this mode: a supabase `Session` carries provider
 * tokens and the browser receives none. `user` is a principal projection that
 * carries the server-issued user id and nothing else.
 *
 * Roles, profile and must-change-password still come from NestJS through the
 * profile manager; the principal summary is never read as authority.
 */
import { useCallback, useEffect, useRef } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { prodConsole } from "@/lib/production-logger";
import { BFF_NOT_ENABLED_MESSAGE, getBffAuthAdapter, type BffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";
import type { BffWebPrincipal } from "@/lib/bff/web-session/contract";
import { flushClientSessionData } from "../auth-helpers";
import type { Profile, UserRole } from "../auth-types";
import type { UserDataLoadOptions, UserDataLoadResult } from "../useProfileManager";

export interface BffAuthSessionOptions {
  enabled: boolean;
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
  adapter?: BffAuthAdapter;
}

/** Signup has no BFF ceremony in the backend yet; BFF mode keeps it disabled. */
export const BFF_SIGNUP_UNAVAILABLE_MESSAGE = "Sign-up is not available yet. Please contact your school administrator.";

/** A `User`-typed projection of the principal: id only, no provider data. */
export function principalUser(principal: BffWebPrincipal): User {
  return {
    id: principal.userId,
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
    created_at: "",
  };
}

export function useBffAuthSession(options: BffAuthSessionOptions) {
  const {
    enabled,
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
    invalidateUserData,
    resetAuthorityVersion,
    transitionAuthority,
    fetchUserData,
  } = options;
  const adapter = options.adapter ?? getBffAuthAdapter();
  const activeUserId = useRef<string | null>(null);

  const clearIdentity = useCallback(() => {
    transitionAuthority();
    resetAuthorityVersion();
    invalidateUserData();
    setProfile(null);
    setRoles([]);
  }, [invalidateUserData, resetAuthorityVersion, setProfile, setRoles, transitionAuthority]);

  const acceptPrincipal = useCallback(
    async (principal: BffWebPrincipal | null) => {
      const nextUserId = principal?.userId ?? null;
      const previous = activeUserId.current;
      if (nextUserId !== previous) {
        clearIdentity();
        // A different identity on a shared tab must not inherit local caches.
        if (previous !== null) await flushClientSessionData();
      }
      activeUserId.current = nextUserId;
      setSession(null);
      setUser(principal ? principalUser(principal) : null);
      if (!principal) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      await fetchUserData(principal.userId, undefined, undefined, { bypassRolesCache: true });
    },
    [clearIdentity, fetchUserData, setIsLoading, setSession, setUser],
  );

  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    adapter
      .currentPrincipal()
      .then((principal) => (mounted ? acceptPrincipal(principal) : undefined))
      .catch((error: unknown) => {
        if (!mounted) return;
        // Fail closed: an unavailable or non-conforming BFF is signed out,
        // never a reason to try the provider SDK.
        prodConsole.error("[AuthContext] BFF session status failed:", error instanceof Error ? error.name : "error");
        activeUserId.current = null;
        setUser(null);
        setSession(null);
        setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [acceptPrincipal, adapter, enabled, setIsLoading, setSession, setUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: Error | null }> => {
      const result = await adapter.signIn(email, password);
      // ADR-007 §7: the session stands but no principal is readable; show the plain state, not a failure.
      if (result.operationsNotEnabled) return { error: new Error(BFF_NOT_ENABLED_MESSAGE) };
      if (result.error || !result.principal) return { error: result.error ?? new Error("Sign-in failed") };
      await acceptPrincipal(result.principal);
      // Lets a later server-side revocation be handled again in this tab.
      void import("@/lib/auth/terminal-unauthorized-handler")
        .then((handler) => handler.noteSignedInAfterRevocation())
        .catch(() => undefined);
      return { error: null };
    },
    [acceptPrincipal, adapter],
  );

  const signOut = useCallback(async (): Promise<void> => {
    // Throws when the server session could not be revoked: the HttpOnly cookie
    // cannot be cleared from script, so signed-out must not be claimed.
    await adapter.signOut();
    activeUserId.current = null;
    await flushClientSessionData();
  }, [adapter]);

  const refreshToken = useCallback(async (): Promise<void> => {
    const principal = await adapter.refresh();
    if (principal && principal.userId !== activeUserId.current) await acceptPrincipal(principal);
  }, [acceptPrincipal, adapter]);

  const principalUserId = useCallback(async (): Promise<string | null> => {
    const principal = await adapter.currentPrincipal();
    return principal?.userId ?? null;
  }, [adapter]);

  return { signIn, signOut, refreshToken, principalUserId };
}
