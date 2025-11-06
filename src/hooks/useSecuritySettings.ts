/**
 * Hook to manage user security settings with database persistence
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface SecuritySettings {
  // Two-Factor Authentication
  two_factor_enabled: boolean;
  two_factor_method: 'sms' | 'email' | 'authenticator' | null;
  two_factor_phone: string | null;

  // Session Settings
  session_timeout_minutes: number;
  auto_logout_enabled: boolean;
  remember_device_enabled: boolean;

  // Privacy Settings
  profile_visibility: 'private' | 'school' | 'public';
  data_sharing_enabled: boolean;
  analytics_tracking_enabled: boolean;

  // Security Alerts
  login_alerts_enabled: boolean;
  password_change_alerts_enabled: boolean;
  security_alerts_enabled: boolean;
}

function getDefaultSettings(): SecuritySettings {
  return {
    two_factor_enabled: false,
    two_factor_method: null,
    two_factor_phone: null,
    session_timeout_minutes: 30,
    auto_logout_enabled: true,
    remember_device_enabled: true,
    profile_visibility: 'school',
    data_sharing_enabled: false,
    analytics_tracking_enabled: true,
    login_alerts_enabled: true,
    password_change_alerts_enabled: true,
    security_alerts_enabled: true,
  };
}

export function useSecuritySettings() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch security settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["security-settings", user?.id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) {
        throw new Error("User not authenticated");
      }

      try {
        const { data, error } = await (supabase as Record<string, unknown>)
          .from("user_security_settings")
          .select(`
            id,
            user_id,
            tenant_id,
            totp_enabled,
            backup_codes,
            otp_channels,
            created_at,
            updated_at
          `)
          .eq("user_id", user.id)
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          import('@/lib/production-logger').then(({ prodConsole }) => {
            prodConsole.warn('Security settings table not available:', error);
          });
          return getDefaultSettings();
        }

        // Return data or defaults
        return (data || getDefaultSettings()) as SecuritySettings;
      } catch (err) {
        import('@/lib/production-logger').then(({ prodConsole }) => {
          prodConsole.warn('Security settings query failed:', err);
        });
        return getDefaultSettings();
      }
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Update security settings
  const updateSettings = useMutation({
    mutationFn: async (newSettings: Partial<SecuritySettings>) => {
      if (!user?.id || !profile?.tenant_id) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await (supabase as Record<string, unknown>)
        .from("user_security_settings")
        .upsert({
          user_id: user.id,
          tenant_id: profile.tenant_id,
          ...newSettings,
        }, {
          onConflict: 'user_id,tenant_id'
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Failed to update security settings");
      return data;
    },
    onSuccess: () => {
      toast.success("Security settings updated successfully");
      queryClient.invalidateQueries({ queryKey: ["security-settings"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to update settings: ${error.message}`);
    },
  });

  return {
    settings,
    isLoading,
    updateSettings,
  };
}
