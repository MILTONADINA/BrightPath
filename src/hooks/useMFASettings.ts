import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// Re-export types from API
export type { MFASettings } from "@/lib/api/sessions";

export function useMFASettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["mfa-settings"],
    queryFn: async () => { return sessionsApi.fetchMFASettings(); },
  });

  const setupMFA = useMutation({
    mutationFn: async (params: { method: "totp" | "sms" | "email"; phone_number?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "mfa_settings");
      const result = await sessionsApi.setupMFASettings(params);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.setup_initiated", entityType: "mfa_settings", details: { method: params.method } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Setup Initiated", description: "Complete verification to enable MFA" }); },
    onError: (error: Error) => { toast({ title: "Error setting up MFA", description: error.message, variant: "destructive" }); },
  });

  const enableMFA = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "mfa_settings", id);
      const result = await sessionsApi.enableMFASettings(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.enabled", entityType: "mfa_settings", entityId: id, details: { enabled: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Enabled", description: "Your account is now more secure" }); },
    onError: (error: Error) => { toast({ title: "Error enabling MFA", description: error.message, variant: "destructive" }); },
  });

  const disableMFA = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "mfa_settings", id);
      const result = await sessionsApi.disableMFASettings(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.disabled", entityType: "mfa_settings", entityId: id, details: { disabled: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Disabled", description: "Two-factor authentication has been turned off" }); },
    onError: (error: Error) => { toast({ title: "Error disabling MFA", description: error.message, variant: "destructive" }); },
  });

  return { settings, isLoading, setupMFA: setupMFA.mutate, enableMFA: enableMFA.mutate, disableMFA: disableMFA.mutate };
}
