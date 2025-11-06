/**
 * Accessibility Preferences Hook
 * Manages user accessibility settings
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";

export interface AccessibilityPreferences {
  id: string;
  user_id: string;
  high_contrast: boolean;
  large_text: boolean;
  reduced_motion: boolean;
  screen_reader_mode: boolean;
  keyboard_navigation: boolean;
  focus_indicators: boolean;
  dark_mode_style: 'system' | 'gray' | 'amoled';
  created_at: string;
  updated_at: string;
}

export function useAccessibility() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: preferences, isLoading } = useQuery({
    queryKey: ["accessibility-preferences", profile?.id],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("accessibility_preferences")
          .select("id, user_id, high_contrast, large_text, reduced_motion, screen_reader_mode, keyboard_navigation, focus_indicators, dark_mode_style, created_at, updated_at")
          .eq("user_id", profile?.id || "")
          .maybeSingle();

        if (error) {
          // Table doesn't exist or other error, return defaults
          if (error.message?.includes('not find the table')) {
            return null;
          }
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error('Error fetching accessibility preferences:', error);
          return null;
        }
        return data as unknown as AccessibilityPreferences | null;
      } catch (err) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error('Unexpected error fetching accessibility preferences:', err);
        return null;
      }
    },
    enabled: !!profile?.id,
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<AccessibilityPreferences>) => {
      const { error } = await supabase
        .from("accessibility_preferences")
        .upsert({
          user_id: profile?.id || "",
          ...updates,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accessibility-preferences"] });
      toast({
        title: "Accessibility settings updated",
        description: "Your preferences have been saved.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update settings",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  // Apply accessibility settings to document
  useEffect(() => {
    if (!preferences) return;

    const root = document.documentElement;

    if (preferences.high_contrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    if (preferences.large_text) {
      root.classList.add('large-text');
    } else {
      root.classList.remove('large-text');
    }

    if (preferences.reduced_motion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }

    if (preferences.focus_indicators) {
      root.classList.add('focus-visible');
    } else {
      root.classList.remove('focus-visible');
    }

    // Apply dark mode style
    root.classList.remove('dark-gray', 'dark-amoled');
    if (preferences.dark_mode_style === 'amoled') {
      root.classList.add('dark-amoled');
    } else if (preferences.dark_mode_style === 'gray') {
      root.classList.add('dark-gray');
    }
  }, [preferences]);

  return {
    preferences,
    isLoading,
    updatePreferences: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
}
