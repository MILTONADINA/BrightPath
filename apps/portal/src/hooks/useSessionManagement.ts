/**
 * Session Management Hooks
 *
 * Provides session listing, logout all devices, and timeout configuration.
 * Part of Phase 4.2 Security Hardening.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import * as sessionsApi from "@/lib/api/sessions";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// ============================================
// Types
// ============================================

export interface Session {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  // R57: the backend (GET /security/sessions/:id/details) emits last_active_at;
  // the prior last_activity_at was never populated for real sessions, so the
  // session pages read undefined -> format(new Date(undefined)) crashed.
  last_active_at: string;
  ip_address?: string;
  user_agent?: string;
  device_type?: "desktop" | "mobile" | "tablet" | "unknown";
  browser?: string;
  os?: string;
  location?: string;
  is_current: boolean;
}

export interface SessionSettings {
  idle_timeout_minutes: number;
  absolute_timeout_hours: number;
  remember_me_days: number;
  max_concurrent_sessions: number;
  require_2fa_after_days: number;
  enforcement?: {
    session_policy: boolean;
    notes?: string[];
  };
}

const DEFAULT_SETTINGS: SessionSettings = {
  idle_timeout_minutes: 30,
  absolute_timeout_hours: 24,
  remember_me_days: 30,
  max_concurrent_sessions: 5,
  require_2fa_after_days: 7,
  enforcement: { session_policy: false },
};

// ============================================
// Device Detection Utilities
// ============================================

function parseUserAgent(ua?: string): { device: string; browser: string; os: string } {
  if (!ua) return { device: "unknown", browser: "Unknown", os: "Unknown" };
  const match = (pairs: [RegExp, string][], fallback: string) =>
    pairs.find(([re]) => re.test(ua))?.[1] ?? fallback;
  const device = match([[/mobile/i, "mobile"], [/tablet|ipad/i, "tablet"]], "desktop");
  // Edge/iOS UAs also contain "Chrome"/"Safari"; check the more specific token first.
  const browser = match(
    [[/edge/i, "Edge"], [/chrome/i, "Chrome"], [/firefox/i, "Firefox"], [/safari/i, "Safari"]],
    "Unknown",
  );
  const os = match(
    [[/windows/i, "Windows"], [/macintosh|mac os/i, "macOS"], [/android/i, "Android"], [/iphone|ipad/i, "iOS"], [/linux/i, "Linux"]],
    "Unknown",
  );
  return { device, browser, os };
}

// ============================================
// Session Hooks
// ============================================

export function useActiveSessions() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["active-sessions", user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error("Not authenticated");

      // Get the current auth session (flat shape from the backend API).
      const currentSession = await sessionsApi.getAuthSession();

      // Fetch from our custom sessions table if the endpoint exists. This is
      // best-effort: when the backend has no session-detail endpoint we fall
      // back to surfacing just the current session instead of erroring out.
      let sessions: Awaited<
        ReturnType<typeof sessionsApi.fetchUserSessionsWithDetails>
      > = [];
      try {
        sessions = await sessionsApi.fetchUserSessionsWithDetails(user.id);
      } catch {
        sessions = [];
      }

      // If we have custom sessions, use those
      if (sessions?.length) {
        return sessions.map((s) => {
          const parsed = parseUserAgent(s.user_agent);
          return {
            ...s,
            device_type: parsed.device,
            browser: parsed.browser,
            os: parsed.os,
            // The details endpoint is sorted by activity and historically
            // labelled index 0 as current. The caller-scoped endpoint resolves
            // the exact row from the JWT session_id claim; only that ID is safe
            // to protect from revocation.
            is_current: Boolean(currentSession?.id && s.id === currentSession.id),
          } as Session;
        });
      }

      // Otherwise, return just the current session (if we have one)
      if (currentSession) {
        const parsed = parseUserAgent(navigator.userAgent);
        return [
          {
            id: currentSession.id || currentSession.access_token,
            user_id: user.id,
            created_at: currentSession.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            last_active_at: new Date().toISOString(),
            user_agent: navigator.userAgent,
            device_type: parsed.device as Session["device_type"],
            browser: parsed.browser,
            os: parsed.os,
            is_current: true,
          },
        ] as Session[];
      }

      return [];
    },
    enabled: !!user?.id,
    refetchInterval: 60000, // Refetch every minute
  });
}

export function useSessionSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["session-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return DEFAULT_SETTINGS;

      // Best-effort: fall back to defaults when the tenant has no stored
      // session settings (or the endpoint is unavailable) instead of erroring.
      try {
        const [sessionSettings, securitySettings] = await Promise.all([
          sessionsApi.fetchTenantSessionSettings(),
          sessionsApi.fetchSecuritySettings(),
        ]);
        return {
          ...(sessionSettings as unknown as SessionSettings),
          enforcement: securitySettings.enforcement,
        };
      } catch {
        return DEFAULT_SETTINGS;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useUpdateSessionSettings() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: Partial<SessionSettings>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "system_settings");

      // Use backend API for session settings
      await backendApi.patch('/auth/session-settings', settings);

      // Audit log - security settings change
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "session_settings.updated",
        entityType: "session_settings",
        details: { settingsChanged: Object.keys(settings) },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session-settings"] });
      toast.success("Session settings updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update settings: ${error.message}`);
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      const result = await sessionsApi.terminateSession(sessionId);

      // Audit log - security action
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "session.revoked",
        entityType: "session",
        entityId: sessionId,
        details: { revoked: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["active-sessions"] });
      toast.success("Session revoked");
    },
    onError: (error: Error) => {
      toast.error(`Failed to revoke session: ${error.message}`);
    },
  });
}

/** Typed payload — an untyped JWT string was being coerced into a truthy
 *  `keepCurrent`, silently skipping the only logout call (R15-12). */
export interface LogoutAllDevicesPayload {
  keepCurrent: boolean;
}

export function useLogoutAllDevices() {
  const { user, profile, signOut } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ keepCurrent }: LogoutAllDevicesPayload) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Self-service routes (@SkipRoles, JWT-derived user) — NOT the admin-only
      // :userId/sign-out-all that 403s for ordinary users (R15-13).
      if (keepCurrent) {
        const current = await sessionsApi.getAuthSession();
        if (!current?.id) throw new Error("Could not identify current session.");
        await backendApi.post("/security/sessions/me/terminate-others", {
          currentSessionId: current.id,
        });
      } else {
        await backendApi.post("/security/sessions/me/terminate-all");
      }
      try {
        await logAuditEvent({
          userId: user.id,
          tenantId: profile.tenant_id,
          action: keepCurrent ? "sessions.logout_all_other" : "sessions.logout_all",
          entityType: "session",
          details: { keepCurrent },
        });
      } finally {
        // Once the server revokes the current session, the portal must clear
        // its Supabase session, query cache, and offline state immediately.
        if (!keepCurrent) await signOut();
      }
    },
    onSuccess: (_, { keepCurrent }) => {
      queryClient.invalidateQueries({ queryKey: ["active-sessions"] });
      toast.success(
        keepCurrent ? "All other devices logged out" : "Logged out of all devices",
      );
    },
    onError: (error: Error) => {
      toast.error(`Failed to logout devices: ${error.message}`);
    },
  });
}

export function useRecordActivity() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) return;

      const authData = await sessionsApi.getAuthSession();
      if (!authData) return;

      // Update last activity in sessions table
      await sessionsApi.updateSessionActivity(authData.access_token);
    },
  });
}

export function useSessionManagement() {
  const { data: sessions, isLoading, error } = useActiveSessions();
  const revokeSession = useRevokeSession();
  const revokeAllOtherSessions = useLogoutAllDevices();

  return {
    sessions,
    isLoading,
    error,
    revokeSession,
    revokeAllOtherSessions,
  };
}
