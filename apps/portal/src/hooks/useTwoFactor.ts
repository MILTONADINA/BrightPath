/**
 * Two-Factor Authentication Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import {
  fetchTwoFactorStatus,
  enableTwoFactor,
  disableTwoFactor,
  type TwoFactorStatus,
} from "@/lib/api/security";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { useAuth } from "@/contexts/AuthContext";

export type { TwoFactorStatus };

/**
 * Hook to fetch 2FA status
 */
export function useTwoFactorStatus() {
  return useQuery({
    queryKey: ["2fa-status"],
    queryFn: fetchTwoFactorStatus,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to enable 2FA
 */
export function useEnableTwoFactor() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      await enableTwoFactor();
      if (profile?.id && profile?.tenant_id) {
          await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: "2fa.enabled",
            entityType: "user_security",
            entityId: profile.id,
          });
      }
    },
    onSuccess: async () => {
       await queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
       toast({ title: "Two-factor authentication enabled" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error enabling 2FA",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

/**
 * Hook to disable 2FA
 */
export function useDisableTwoFactor() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      await disableTwoFactor();
      if (profile?.id && profile?.tenant_id) {
          await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: "2fa.disabled",
            entityType: "user_security",
            entityId: profile.id,
          });
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
      toast({ title: "Two-factor authentication disabled" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error disabling 2FA",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
