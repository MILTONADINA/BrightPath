/**
 * BFF session restore (ADR-005). Page load and post-login both read the portal
 * session through the cookie-backed status route. The browser has no provider
 * session, so the user object carries only the canonical principal id; profile
 * and roles then load through the same-origin BFF.
 */
import type { Session, User } from "@supabase/supabase-js";
import { bffStatus, type BffPrincipal } from "@/lib/auth/bff-web-session";
import { prodConsole } from "@/lib/production-logger";
import type { UserDataLoadOptions, UserDataLoadResult } from "./useProfileManager";

export interface BffRestoreCallbacks {
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setIsLoading: (loading: boolean) => void;
  fetchUserData: (
    userId: string,
    userEmail?: string,
    accessToken?: string,
    options?: UserDataLoadOptions,
  ) => Promise<UserDataLoadResult | undefined>;
}

export function bffUserFromPrincipal(principal: BffPrincipal): User {
  return {
    id: principal.userId,
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
    created_at: "",
  };
}

/** Adopts an authenticated BFF principal. No token is passed; the cookie authenticates. */
export async function adoptBffPrincipal(
  principal: BffPrincipal,
  callbacks: BffRestoreCallbacks,
): Promise<void> {
  callbacks.setSession(null);
  callbacks.setUser(bffUserFromPrincipal(principal));
  callbacks.setIsLoading(true);
  await callbacks.fetchUserData(principal.userId, undefined, undefined, {});
}

/** Reads the portal session and adopts it if present; otherwise ends loading. */
export async function restoreBffSession(
  callbacks: BffRestoreCallbacks,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  try {
    const principal = await bffStatus();
    if (!isCurrent()) return;
    if (!principal) {
      callbacks.setIsLoading(false);
      return;
    }
    await adoptBffPrincipal(principal, callbacks);
  } catch (error) {
    if (!isCurrent()) return;
    prodConsole.error("[AuthContext] Failed to restore portal session:", error);
    callbacks.setIsLoading(false);
  }
}
