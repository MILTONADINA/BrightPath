/**
 * Accessibility Hook - with authorization
 */

import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { AccessibilityPreferences } from "@/lib/api/analytics";

/**
 * Full preference set the UI toggles. The four DTO-backed booleans
 * (high_contrast, reduce_motion, large_text, screen_reader_optimized) are
 * persisted server-side; focus_indicators and keyboard_navigation are
 * local-only UI affordances and are NEVER sent to the backend (the
 * UpdateAccessibilityPreferencesDto rejects unknown keys via
 * forbidNonWhitelisted, so including them would 400 the whole save).
 */
export interface UiAccessibilityPreferences extends analyticsApi.AccessibilityPreferences {
  focus_indicators: boolean;
  keyboard_navigation: boolean;
}

const DEFAULT_PREFERENCES: UiAccessibilityPreferences = {
  large_text: false, high_contrast: false, focus_indicators: true, keyboard_navigation: true, screen_reader_optimized: false, reduce_motion: false,
};

export function useAccessibility() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [localPrefs, setLocalPrefs] = useState<Partial<UiAccessibilityPreferences>>(() => {
    if (typeof window === "undefined") return {};
    const stored = localStorage.getItem("accessibility-preferences");
    if (stored) { try { return JSON.parse(stored); } catch { return {}; } }
    return {};
  });

  const { data: dbPreferences, isLoading, error } = useQuery({
    queryKey: ["accessibility-preferences", profile?.id],
    queryFn: async () => { if (!profile?.id) return null; return analyticsApi.fetchAccessibilityPreferences(); },
    enabled: !!profile?.id,
  });

  const preferences: UiAccessibilityPreferences = useMemo(() => ({
    ...DEFAULT_PREFERENCES, ...dbPreferences, ...localPrefs,
  }), [dbPreferences, localPrefs]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("high-contrast", preferences.high_contrast);
    root.classList.toggle("large-text", preferences.large_text);
    root.classList.toggle("focus-indicators", preferences.focus_indicators);
    root.classList.toggle("reduced-motion", preferences.reduce_motion);
  }, [preferences]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<UiAccessibilityPreferences>) => {
      const newPrefs = { ...preferences, ...updates };
      localStorage.setItem("accessibility-preferences", JSON.stringify(newPrefs));
      setLocalPrefs(newPrefs);

      if (profile?.id && profile?.tenant_id) {
        await requirePermission(profile.id, "update", "accessibility_preferences");
        // Send ONLY the four DTO-whitelisted booleans. user/tenant are derived
        // server-side from the JWT; focus_indicators/keyboard_navigation are
        // local-only and would trip forbidNonWhitelisted (→ 400).
        const serverPayload: Partial<analyticsApi.AccessibilityPreferences> = {
          high_contrast: newPrefs.high_contrast,
          reduce_motion: newPrefs.reduce_motion,
          large_text: newPrefs.large_text,
          screen_reader_optimized: newPrefs.screen_reader_optimized,
        };
        await analyticsApi.upsertAccessibilityPreferences(serverPayload);
        await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "accessibility_preferences.updated", entityType: "accessibility_preferences", details: { updates: Object.keys(updates) } });
      }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["accessibility-preferences"] }); },
    onError: (error: unknown) => { toast({ title: "Failed to update preferences", description: error instanceof Error ? error.message : String(error), variant: "destructive" }); },
  });

  return { preferences, isLoading, error, updatePreference: updateMutation.mutate, isUpdating: updateMutation.isPending };
}
