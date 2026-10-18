import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as notificationsApi from "@/lib/api/notifications";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { NotificationPreferences } from "@/lib/api/notifications";

export function useNotificationPreferences() {
  return useQuery({
    queryKey: ["notification-preferences"],
    queryFn: async () => {
      return notificationsApi.fetchNotificationPreferences();
    },
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (preferences: notificationsApi.NotificationPreferences) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "notification_preferences");

      const result = await notificationsApi.updateNotificationPreferences(preferences);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "notification_preferences.updated", entityType: "notification_preferences",
        details: { updated: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      toast.success("Notification preferences updated");
    },
    onError: (error: Error) => { toast.error(`Failed to update: ${error.message}`); },
  });
}
