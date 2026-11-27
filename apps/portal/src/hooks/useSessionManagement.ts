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
import { failureSummaryText, parseTypedFailure } from "@/lib/api/validationFailure";
import {
  DEFAULT_SESSION_SETTINGS,
  parseUserAgent,
  type Session,
  type SessionSettings,
} from "./session-management-helpers";

export type { Session, SessionSettings } from "./session-management-helpers";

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

      // The server inventory is authoritative. A locally known browser session
      // is not evidence that the inventory is complete, so detail failures must
      // remain query errors rather than becoming a successful one-device list.
      const sessions = await sessionsApi.fetchUserSessionsWithDetails(user.id);

      // If we have custom sessions, use those
      if (sessions?.length) {
        return sessions.map((s): Session => {
          const parsed = parseUserAgent(s.user_agent);
          return {
            ...s,
            // The session inventory has no separate update stamp; last activity is the latest change.
            updated_at: s.last_active_at,
            device_type: parsed.device,
            browser: parsed.browser,
            os: parsed.os,
            // The details endpoint is sorted by activity and historically
            // labelled index 0 as current. The caller-scoped endpoint resolves
            // the exact row from the JWT session_id claim; only that ID is safe
            // to protect from revocation.
            is_current: Boolean(currentSession?.id && s.id === currentSession.id),
          };
        });
      }

      // Otherwise, return just the current session (if we have one)
      if (currentSession) {
        const parsed = parseUserAgent(navigator.userAgent);
        return [
          {
            id: currentSession.id || currentSession.session_id,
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
      if (!profile?.tenant_id) return DEFAULT_SESSION_SETTINGS;

      const [sessionSettings, securitySettings] = await Promise.all([
        sessionsApi.fetchTenantSessionSettings(),
        sessionsApi.fetchSecuritySettings(),
      ]);
      return {
        ...(sessionSettings as unknown as SessionSettings),
        enforcement: securitySettings.enforcement,
      };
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
      void queryClient.invalidateQueries({ queryKey: ["session-settings"] });
      toast.success("Session settings updated");
    },
    onError: (error: Error) => {
      // US-53.2: text comes from the typed failure code, never the server message.
      toast.error(failureSummaryText(parseTypedFailure(error)));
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
      void queryClient.invalidateQueries({ queryKey: ["active-sessions"] });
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
      void queryClient.invalidateQueries({ queryKey: ["active-sessions"] });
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
      await sessionsApi.updateSessionActivity(authData.id);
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
