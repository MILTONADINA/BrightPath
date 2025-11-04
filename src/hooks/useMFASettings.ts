import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface MFASettings {
  id: string;
  user_id: string;
  method: "totp" | "sms" | "email";
  is_enabled: boolean;
  phone_number?: string;
  verified_at?: string;
  created_at: string;
  updated_at: string;
}

export function useMFASettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["mfa-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mfa_settings" as any)
        .select("*")
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data as unknown as MFASettings | null;
    },
  });

  const setupMFA = useMutation({
    mutationFn: async (params: {
      method: "totp" | "sms" | "email";
      phone_number?: string;
    }) => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("mfa_settings" as any)
        .upsert({
          user_id: user.user.id,
          method: params.method,
          phone_number: params.phone_number,
          is_enabled: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-settings"] });
      toast({
        title: "MFA Setup Initiated",
        description: "Complete verification to enable MFA",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error setting up MFA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const enableMFA = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("mfa_settings" as any)
        .update({ is_enabled: true, verified_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-settings"] });
      toast({
        title: "MFA Enabled",
        description: "Your account is now more secure",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error enabling MFA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disableMFA = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("mfa_settings" as any)
        .update({ is_enabled: false })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mfa-settings"] });
      toast({
        title: "MFA Disabled",
        description: "Two-factor authentication has been turned off",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error disabling MFA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    settings,
    isLoading,
    setupMFA: setupMFA.mutate,
    enableMFA: enableMFA.mutate,
    disableMFA: disableMFA.mutate,
  };
}
