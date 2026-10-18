import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { MFASettings } from "@/lib/api/sessions";

export function useMFASettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  // Every /security/mfa route is keyed by :userId (ParseUUIDPipe + assertMfaSelfOrAdmin),
  // so the authenticated profile.id — NOT a settings row id — is the path segment.
  const {
    data: settings,
    isLoading,
    isError,
    error,
    refetch,
    isSuccess,
  } = useQuery({
    queryKey: ["mfa-settings", profile?.id],
    queryFn: async () => (profile?.id ? sessionsApi.fetchMFASettings(profile.id) : null),
    enabled: !!profile?.id,
  });

  const setupMFA = useMutation({
    mutationFn: async (params: { method: "totp" }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      const result = await sessionsApi.setupMFASettings(profile.id, params.method);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.setup_initiated", entityType: "mfa_settings", details: { method: params.method } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Setup Initiated", description: "Scan the QR code, then enter a code to enable MFA" }); },
    onError: (error: Error) => { toast({ title: "Error setting up MFA", description: error.message, variant: "destructive" }); },
  });

  const enableMFA = useMutation({
    mutationFn: async (code: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await sessionsApi.enableMFASettings(profile.id, code);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.enabled", entityType: "mfa_settings", entityId: profile.id, details: { enabled: true } });
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Enabled", description: "Your account is now more secure" }); },
    onError: (error: Error) => { toast({ title: "Error enabling MFA", description: error.message, variant: "destructive" }); },
  });

  const verifyMFA = useMutation({
    mutationFn: async (code: string) => {
      if (!profile?.id) throw new Error("Not authenticated");
      // The verification endpoint both validates an enrolled factor and stamps
      // MFA proof onto the current backend session. It is therefore required on
      // every fresh session, not only during initial factor enrollment.
      await sessionsApi.enableMFASettings(profile.id, code);
    },
    onSuccess: () => {
      toast({
        title: "Session verified",
        description: "Multi-factor verification is complete for this session",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disableMFA = useMutation({
    mutationFn: async () => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await sessionsApi.disableMFASettings(profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mfa.disabled", entityType: "mfa_settings", entityId: profile.id, details: { disabled: true } });
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["mfa-settings"] }); toast({ title: "MFA Disabled", description: "Two-factor authentication has been turned off" }); },
    onError: (error: Error) => { toast({ title: "Error disabling MFA", description: error.message, variant: "destructive" }); },
  });

  return {
    settings,
    isLoading,
    isError,
    error,
    refetch,
    isSuccess,
    setupMFA: setupMFA.mutate,
    isSettingUp: setupMFA.isPending,
    enableMFA: enableMFA.mutate,
    isEnabling: enableMFA.isPending,
    verifyMFA: verifyMFA.mutate,
    isVerifying: verifyMFA.isPending,
    disableMFA: disableMFA.mutate,
    isDisabling: disableMFA.isPending,
  };
}
