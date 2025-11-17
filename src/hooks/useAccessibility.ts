/**
 * Accessibility Hook
 * Manages accessibility preferences: high contrast, text size, RTL support
 */

import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface AccessibilityPreferences {
  id?: string;
  user_id: string;
  tenant_id: string;
  large_text: boolean;
  high_contrast: boolean;
  focus_indicators: boolean;
  keyboard_navigation: boolean;
  screen_reader_optimized: boolean;
  reduce_motion: boolean;
  created_at?: string;
  updated_at?: string;
}

const DEFAULT_PREFERENCES: Omit<AccessibilityPreferences, "user_id" | "tenant_id"> = {
  large_text: false,
  high_contrast: false,
  focus_indicators: true,
  keyboard_navigation: true,
  screen_reader_optimized: false,
  reduce_motion: false,
};

export function useAccessibility() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load preferences from localStorage first (for immediate UI update)
  const [localPrefs, setLocalPrefs] = useState<Partial<AccessibilityPreferences>>(() => {
    if (typeof window === "undefined") return {};
    const stored = localStorage.getItem("accessibility-preferences");
    return stored ? JSON.parse(stored) : {};
  });

  // Load from database
  const { data: dbPreferences, isLoading } = useQuery({
    queryKey: ["accessibility-preferences", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      try {
        const { data, error } = await supabase
          .from("user_accessibility_preferences")
          .select("*")
          .eq("user_id", profile.id)
          .maybeSingle();

        if (error && error.code !== "PGRST116") {
          if (error.message?.includes("not find the table")) {
            return null;
          }
          throw error;
        }
        return data as AccessibilityPreferences | null;
      } catch {
        return null;
      }
    },
    enabled: !!profile?.id,
  });

  // Merge database and local preferences
  const preferences: AccessibilityPreferences = useMemo(() => ({
    ...DEFAULT_PREFERENCES,
    user_id: profile?.id || "",
    tenant_id: profile?.tenant_id || "",
    ...dbPreferences,
    ...localPrefs,
  }), [profile?.id, profile?.tenant_id, dbPreferences, localPrefs]);

  // Apply preferences to document
  useEffect(() => {
    if (typeof document === "undefined") return;

    const root = document.documentElement;

    // High contrast
    if (preferences.high_contrast) {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }

    // Large text
    if (preferences.large_text) {
      root.classList.add("large-text");
    } else {
      root.classList.remove("large-text");
    }

    // Focus indicators
    if (preferences.focus_indicators) {
      root.classList.add("focus-indicators");
    } else {
      root.classList.remove("focus-indicators");
    }

    // Reduced motion
    if (preferences.reduce_motion) {
      root.classList.add("reduced-motion");
    } else {
      root.classList.remove("reduced-motion");
    }
  }, [preferences]);

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<AccessibilityPreferences>) => {
      const newPrefs = { ...preferences, ...updates };

      // Update localStorage immediately
      localStorage.setItem("accessibility-preferences", JSON.stringify(newPrefs));
      setLocalPrefs(newPrefs);

      // Update database if user is logged in
      if (profile?.id) {
        const { error } = await supabase
          .from("user_accessibility_preferences")
          .upsert({
            user_id: profile.id,
            tenant_id: profile.tenant_id || "",
            ...newPrefs,
          });

        if (error && !error.message?.includes("not find the table")) {
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accessibility-preferences"] });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update preferences",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    },
  });

  return {
    preferences,
    isLoading,
    updatePreference: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
}
