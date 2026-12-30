/**
 * Feature 42 BFF-mode auth provider (FR-002, FR-007, FR-018, US-42.3).
 *
 * Supplies the same AuthContext as the transitional legacy provider, but:
 * - imports no Supabase client and calls no provider Auth (no
 *   signInWithPassword / signInWithOAuth / refreshSession / signOut / MFA);
 * - `session` is always null: the browser holds no provider token;
 * - identity comes from `GET /auth/web-session/status`, profile and roles from
 *   live cookie reads on every transition (no client role cache);
 * - `disabled` renders the explicit auth-unavailable state with no network
 *   call and no fallback to a persisted browser session.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "@/lib/auth/auth-context-object";
import type { AuthContextType, Profile, UserRole } from "@/contexts/auth-types";
import { checkHasAnyRole, checkHasPermission, checkHasRole } from "@/contexts/auth-utils";
import { getBffSessionClient, type BffSessionClient } from "./bff-session-client";
import { BFF_COPY, loginFailureCopy, type BffPrincipal } from "./bff-session-types";
import { loadPrincipalData } from "./bff-principal-data";
import { invalidateSessionRoles } from "@/lib/auth/session-roles";
import { currentSchoolOf } from "@/lib/auth/current-school";
import { clearMfaRequired, markMfaRequired } from "./mfa-requirement";
import { purgeLegacyProviderSession } from "./local-private-state";
import { useBffSessionState } from "./use-bff-session";

/** Minimal identity object for `useAuth().user`; carries no token or metadata. */
function bffUserOf(principal: BffPrincipal): User {
  return {
    id: principal.userId,
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
    created_at: "",
  } as User;
}

interface BffAuthProviderProps {
  children: ReactNode;
  /** True when the portal is not in BFF mode: explicit auth-unavailable state. */
  disabled?: boolean;
  client?: BffSessionClient;
}

export function BffAuthProvider({ children, disabled = false, client: injected }: BffAuthProviderProps) {
  const client = useMemo(() => injected ?? getBffSessionClient(), [injected]);
  const state = useBffSessionState(client);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  /** ADR-006: leaf schools of the principal's current grants (`grant_schools`). */
  const [grantSchools, setGrantSchools] = useState<string[]>([]);
  /** The principal whose profile/roles are loaded; null while loading. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loadRevision = useRef(0);

  const principal = !disabled && state.kind === "authenticated" ? state.principal : null;
  const principalId = principal?.userId ?? null;
  const user = useMemo(() => (principal ? bffUserOf(principal) : null), [principal]);

  useEffect(() => {
    if (disabled) return;
    // Any provider tokens a legacy build persisted on this device are removed
    // before the first BFF request (FR-007 canary hygiene).
    purgeLegacyProviderSession();
    void client.bootstrap();
  }, [client, disabled]);

  /** "ok": live profile/roles committed; "failed": refused or unavailable; "superseded": a newer load won. */
  const loadData = useCallback(
    async (userId: string): Promise<"ok" | "failed" | "superseded"> => {
      const revision = ++loadRevision.current;
      const result = await loadPrincipalData(userId);
      if (revision !== loadRevision.current) return "superseded";
      if (result.kind === "ok") {
        setProfile(result.profile);
        setRoles(result.roles);
        setGrantSchools(result.grantSchools);
      } else {
        setProfile(null);
        setRoles([]);
        setGrantSchools([]);
        if (result.kind === "denied") await client.fenceFromDenial();
        if (result.kind === "mfa_required") markMfaRequired();
      }
      setLoadedFor(userId);
      return result.kind === "ok" ? "ok" : "failed";
    },
    [client],
  );

  useEffect(() => {
    // Content is locked synchronously on every principal transition.
    loadRevision.current += 1;
    setProfile(null);
    setRoles([]);
    setGrantSchools([]);
    setLoadedFor(null);
    clearMfaRequired();
    queryClient.clear();
    if (!disabled && principalId) void loadData(principalId);
  }, [disabled, principalId, loadData, queryClient]);

  const signIn = useCallback<AuthContextType["signIn"]>(
    async (email, password) => {
      if (disabled) return { error: new Error(BFF_COPY.disabled) };
      if (!email.includes("@")) return { error: new Error("Please sign in with your email address") };
      const result = await client.login(email, password);
      return result.ok ? { error: null } : { error: new Error(loginFailureCopy(result.reason)) };
    },
    [client, disabled],
  );

  const signOut = useCallback(async () => {
    if (!disabled) {
      const outcome = await client.logout();
      if (outcome === "unconfirmed") throw new Error(BFF_COPY.signOutUnconfirmed);
      if (outcome === "release-unavailable") throw new Error(BFF_COPY.signOutReleaseUnavailable);
    }
    queryClient.clear();
    void navigate("/", { replace: true });
  }, [client, disabled, navigate, queryClient]);

  const refreshToken = useCallback(async () => {
    if (disabled) return;
    await client.refresh();
  }, [client, disabled]);

  // A reload that did not read live profile and roles (429, outage, denial)
  // rejects, so a caller holding a redirect never routes on the emptied state.
  const refreshUserData = useCallback(async () => {
    // An explicit reload is an invalidation: it must observe a role, tenant or
    // elevation change made since the session's shared read settled.
    invalidateSessionRoles();
    if (principalId && (await loadData(principalId)) === "failed") {
      throw new Error("Account details could not be reloaded");
    }
  }, [principalId, loadData]);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      session: null,
      profile,
      roles,
      grantSchools,
      isLoading:
        !disabled && (state.kind === "unknown" || (principalId !== null && loadedFor !== principalId)),
      signUp: async () => ({ error: new Error(BFF_COPY.signupUnavailable) }),
      signIn,
      signOut,
      refreshToken,
      refreshUserData,
      hasRole: (role) => checkHasRole(roles, role),
      hasAnyRole: (list) => checkHasAnyRole(roles, list),
      hasPermission: (permission) => checkHasPermission(roles, permission),
      getCurrentTenantId: () => profile?.tenant_id ?? principal?.tenantId ?? null,
      getCurrentSchoolId: () => currentSchoolOf(profile, grantSchools),
      getCurrentOrganizationId: () => currentSchoolOf(profile, grantSchools),
      getCurrentUserRoles: () => roles,
    }),
    [
      user, profile, roles, grantSchools, disabled, state.kind, principalId, loadedFor,
      signIn, signOut, refreshToken, refreshUserData, principal,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      <Fragment key={principalId ?? "no-principal"}>{children}</Fragment>
    </AuthContext.Provider>
  );
}
