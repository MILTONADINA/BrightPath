import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { UserSessionDetailed as UserSession } from "@/lib/api/sessions";

export function useUserSessions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  const { data: sessions, isLoading, error } = useQuery({
    queryKey: ["user-sessions"],
    queryFn: async () => {
      return sessionsApi.fetchActiveUserSessions();
    },
  });

  const revokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "delete", "user_sessions", sessionId);

      const result = await sessionsApi.revokeUserSession(sessionId);

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "session.revoked", entityType: "user_session", entityId: sessionId,
        details: { revoked: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      toast({ title: "Session Revoked", description: "The session has been successfully revoked" });
    },
    onError: (error: Error) => {
      toast({ title: "Error revoking session", description: error.message, variant: "destructive" });
    },
  });

  const revokeAllSessions = useMutation({
    mutationFn: async () => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "delete", "user_sessions");

      // Self-service: terminate ALL of the caller's own sessions. The admin-only
      // :userId/revoke-all route 403s for ordinary users and, called with no
      // userId, built /security/sessions/undefined/revoke-all -> 400 (R15-13).
      const result = await backendApi.post("/security/sessions/me/terminate-all");

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "sessions.all_revoked", entityType: "user_session",
        details: { allRevoked: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      toast({ title: "All Sessions Revoked", description: "All active sessions have been terminated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error revoking sessions", description: error.message, variant: "destructive" });
    },
  });

  return { sessions, isLoading, error, revokeSession: revokeSession.mutate, revokeAllSessions: revokeAllSessions.mutate };
}
