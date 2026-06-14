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

const DEFAULT_PREFERENCES: Omit<analyticsApi.AccessibilityPreferences, "user_id" | "tenant_id"> = {
  large_text: false, high_contrast: false, focus_indicators: true, keyboard_navigation: true, screen_reader_optimized: false, reduce_motion: false,
};

export function useAccessibility() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [localPrefs, setLocalPrefs] = useState<Partial<analyticsApi.AccessibilityPreferences>>(() => {
    if (typeof window === "undefined") return {};
    const stored = localStorage.getItem("accessibility-preferences");
    if (stored) { try { return JSON.parse(stored); } catch { return {}; } }
    return {};
  });

  const { data: dbPreferences, isLoading, error } = useQuery({
    queryKey: ["accessibility-preferences", profile?.id],
    queryFn: async () => { if (!profile?.id) return null; return analyticsApi.fetchAccessibilityPreferences(profile.id); },
    enabled: !!profile?.id,
  });

  const preferences: analyticsApi.AccessibilityPreferences = useMemo(() => ({
    ...DEFAULT_PREFERENCES, user_id: profile?.id || "", tenant_id: profile?.tenant_id || "", ...dbPreferences, ...localPrefs,
  }), [profile?.id, profile?.tenant_id, dbPreferences, localPrefs]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("high-contrast", preferences.high_contrast);
    root.classList.toggle("large-text", preferences.large_text);
    root.classList.toggle("focus-indicators", preferences.focus_indicators);
    root.classList.toggle("reduced-motion", preferences.reduce_motion);
  }, [preferences]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<analyticsApi.AccessibilityPreferences>) => {
      const newPrefs = { ...preferences, ...updates };
      localStorage.setItem("accessibility-preferences", JSON.stringify(newPrefs));
      setLocalPrefs(newPrefs);

      if (profile?.id && profile?.tenant_id) {
        await requirePermission(profile.id, "update", "accessibility_preferences");
        await analyticsApi.upsertAccessibilityPreferences({ ...newPrefs, user_id: profile.id, tenant_id: profile.tenant_id });
        await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "accessibility_preferences.updated", entityType: "accessibility_preferences", details: { updates: Object.keys(updates) } });
      }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["accessibility-preferences"] }); },
    onError: (error: unknown) => { toast({ title: "Failed to update preferences", description: error instanceof Error ? error.message : String(error), variant: "destructive" }); },
  });

  return { preferences, isLoading, error, updatePreference: updateMutation.mutate, isUpdating: updateMutation.isPending };
}
