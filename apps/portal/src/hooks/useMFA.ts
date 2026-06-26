/**
 * MFA Management Hook
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { MFAMethod } from "@/lib/api/sessions";

export function useMFA() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: methods, isLoading } = useQuery({
    queryKey: ["mfa-methods", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      return sessionsApi.fetchMFAMethods(user.id);
    },
    enabled: !!user?.id,
  });

  const setupMutation = useMutation({
    mutationFn: async ({ method }: { method: 'totp' | 'sms' | 'email' }) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "create", "mfa_methods");

      // Secret + QR are generated server-side by the enable route; never client-side.
      const result = await sessionsApi.setupMFAMethod(user.id, method);

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "mfa.method_setup", entityType: "mfa_method",
        details: { method },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({ title: "MFA method added", description: "Please verify your MFA method to activate it." });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to setup MFA", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ id, code }: { id: string; code: string }) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "update", "mfa_methods", id);

      // The TOTP code is validated server-side; the secret stays on the backend.
      const res = await sessionsApi.verifyTOTPCode(code);
      if (!res.valid) throw new Error(res.message || "Invalid verification code");

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "mfa.method_verified", entityType: "mfa_method", entityId: id,
        details: { verified: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({ title: "MFA verified", description: "Your MFA method is now active." });
    },
    onError: (error: unknown) => {
      toast({ title: "Verification failed", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "delete", "mfa_methods", id);

      // Per-user model: disabling clears the (single) enrollment server-side.
      await sessionsApi.disableMFA(user.id);

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "mfa.method_removed", entityType: "mfa_method", entityId: id,
        details: { removed: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({ title: "MFA method removed" });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to remove MFA", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  return {
    methods: methods || [], isLoading,
    setupMFA: setupMutation.mutate, setupMFAAsync: setupMutation.mutateAsync,
    verifyMFA: verifyMutation.mutate, removeMFA: removeMutation.mutate,
    isSettingUp: setupMutation.isPending, isVerifying: verifyMutation.isPending, isRemoving: removeMutation.isPending,
  };
}
