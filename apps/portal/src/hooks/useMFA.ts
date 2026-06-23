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

function generateTOTPSecret(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let secret = '';
  for (let i = 0; i < 32; i++) { secret += chars[Math.floor(Math.random() * chars.length)]; }
  return secret;
}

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

      const secret = method === 'totp' ? generateTOTPSecret() : undefined;
      const result = await sessionsApi.setupMFAMethod(user.id, method, secret);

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

      const mfaMethod = await sessionsApi.getMFAMethodWithSecret(id, user.id);
      if (!mfaMethod) throw new Error("MFA method not found");

      if (mfaMethod.method === "totp" && mfaMethod.secret) {
        const res = await sessionsApi.verifyTOTPCode(code, mfaMethod.secret);
        if (!res.valid) throw new Error(res.message || "Invalid verification code");
      }

      await sessionsApi.verifyMFAMethod(id);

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

      await sessionsApi.removeMFAMethod(id);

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
