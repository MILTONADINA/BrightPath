/**
 * Locale Preferences Hook
 * Manages user locale and format preferences
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface LocalePreference {
  id: string;
  user_id: string;
  tenant_id: string;
  locale_code: string;
  date_format: string;
  time_format: '12h' | '24h';
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface SupportedLocale {
  id: string;
  tenant_id: string;
  locale_code: string;
  locale_name: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export function useLocale() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: supportedLocales } = useQuery({
    queryKey: ["supported-locales", profile?.tenant_id],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("supported_locales")
          .select("id, tenant_id, locale_code, locale_name, is_default, is_active, created_at")
          .eq("tenant_id", profile?.tenant_id ?? "")
          .eq("is_active", true)
          .order("locale_name");

        if (error?.message?.includes('not find the table')) {
          return [];
        }
        if (error) throw error;
        return data as unknown as SupportedLocale[];
      } catch {
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: userPreference, isLoading } = useQuery({
    queryKey: ["locale-preference", profile?.id],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("user_locale_preferences")
          .select("id, user_id, tenant_id, locale_code, date_format, time_format, timezone, created_at, updated_at")
          .eq("user_id", profile?.id ?? "")
          .single();

        if (error && error.code !== 'PGRST116') {
          if (error.message?.includes('not find the table')) {
            return null;
          }
          throw error;
        }
        return data as unknown as LocalePreference | null;
      } catch {
        return null;
      }
    },
    enabled: !!profile?.id,
  });

  const updateMutation = useMutation({
    mutationFn: async (preferences: Partial<LocalePreference>) => {
      const { error } = await supabase
        .from("user_locale_preferences")
        .upsert({
          user_id: profile?.id ?? "",
          tenant_id: profile?.tenant_id ?? "",
          ...preferences,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locale-preference"] });
      toast({
        title: "Preferences updated",
        description: "Your locale preferences have been saved.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update preferences",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const currentLocale = userPreference?.locale_code ||
    supportedLocales?.find(l => l.is_default)?.locale_code ||
    'en';

  return {
    supportedLocales: supportedLocales || [],
    userPreference,
    currentLocale,
    isLoading,
    updatePreference: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
}
