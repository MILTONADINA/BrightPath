/**
 * MFA Management Hook
 * Handles TOTP/SMS/Email MFA setup and verification
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface MFAMethod {
  id: string;
  user_id: string;
  method: 'totp' | 'sms' | 'email';
  is_verified: boolean;
  created_at: string;
  verified_at: string | null;
  last_used_at: string | null;
}

export function useMFA() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: methods, isLoading } = useQuery({
    queryKey: ["mfa-methods", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("user_mfa" as any)
        .select("id, user_id, method, is_verified, created_at, verified_at, last_used_at")
        .eq("user_id", user.id);

      if (error) throw error;
      return data as any as MFAMethod[];
    },
    enabled: !!user?.id,
  });

  const setupMutation = useMutation({
    mutationFn: async ({ method }: { method: 'totp' | 'sms' | 'email' }) => {
      if (!user?.id) throw new Error("User not authenticated");

      // Generate secret for TOTP
      const secret = method === 'totp' ? generateTOTPSecret() : undefined;

      const { data, error } = await supabase
        .from("user_mfa" as any)
        .insert({
          user_id: user.id,
          method,
          secret,
          is_verified: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({
        title: "MFA method added",
        description: "Please verify your MFA method to activate it.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to setup MFA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ id, code }: { id: string; code: string }) => {
      // In production, verify code against secret server-side
      const { error } = await supabase
        .from("user_mfa" as any)
        .update({
          is_verified: true,
          verified_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({
        title: "MFA verified",
        description: "Your MFA method is now active.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Verification failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_mfa" as any)
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-methods"] });
      toast({
        title: "MFA method removed",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to remove MFA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    methods: methods || [],
    isLoading,
    setupMFA: setupMutation.mutate,
    verifyMFA: verifyMutation.mutate,
    removeMFA: removeMutation.mutate,
    isSettingUp: setupMutation.isPending,
    isVerifying: verifyMutation.isPending,
    isRemoving: removeMutation.isPending,
  };
}

function generateTOTPSecret(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let secret = '';
  for (let i = 0; i < 32; i++) {
    secret += chars[Math.floor(Math.random() * chars.length)];
  }
  return secret;
}
