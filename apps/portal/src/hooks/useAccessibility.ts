/**
 * Accessibility Hook - with authorization
 */

import { useState, useEffect, useMemo } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as accessibilityApi from '@/lib/api/accessibility-preferences';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/useToast';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { applyAccessibilityPreferences } from '@/lib/accessibility/preference-effects';

export type { AccessibilityPreferences } from '@/lib/api/accessibility-preferences';

/**
 * Full preference set the UI toggles. The four DTO-backed booleans
 * (high_contrast, reduce_motion, large_text, screen_reader_optimized) are
 * persisted server-side; focus_indicators and keyboard_navigation are
 * local-only UI affordances and are NEVER sent to the backend (the
 * UpdateAccessibilityPreferencesDto rejects unknown keys via
 * forbidNonWhitelisted, so including them would 400 the whole save).
 */
export interface UiAccessibilityPreferences extends accessibilityApi.AccessibilityPreferences {
  focus_indicators: boolean;
  keyboard_navigation: boolean;
}

const DEFAULT_PREFERENCES: UiAccessibilityPreferences = {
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

  const [localPrefs, setLocalPrefs] = useState<Partial<UiAccessibilityPreferences>>(() => {
    if (typeof window === 'undefined') return {};
    const stored = browserStore.getItem('accessibilityPreferences');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return {};
      }
    }
    return {};
  });

  const {
    data: dbPreferences,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['accessibility-preferences', profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return accessibilityApi.fetchAccessibilityPreferences();
    },
    enabled: !!profile?.id,
  });

  const preferences: UiAccessibilityPreferences = useMemo(
    () => ({
      ...DEFAULT_PREFERENCES,
      ...dbPreferences,
      ...localPrefs,
    }),
    [dbPreferences, localPrefs]
  );

  // Apply the preferences, don't just record them. `high-contrast` and
  // `reduced-motion` have rules in index.css; `large-text` and
  // `focus-indicators` had NONE anywhere in the portal, so both toggles
  // persisted (localStorage + backend) and changed nothing on screen.
  // preference-effects.ts installs the rules that make them real
  // (INV-TRUTH-003).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    applyAccessibilityPreferences(
      {
        high_contrast: preferences.high_contrast,
        large_text: preferences.large_text,
        focus_indicators: preferences.focus_indicators,
        reduce_motion: preferences.reduce_motion,
      },
      document
    );
  }, [preferences]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<UiAccessibilityPreferences>) => {
      const newPrefs = { ...preferences, ...updates };
      browserStore.setItem('accessibilityPreferences', JSON.stringify(newPrefs));
      setLocalPrefs(newPrefs);

      if (profile?.id && profile?.tenant_id) {
        await requirePermission(profile.id, 'update', 'accessibility_preferences');
        // Send ONLY the four DTO-whitelisted booleans. user/tenant are derived
        // server-side from the JWT; focus_indicators/keyboard_navigation are
        // local-only and would trip forbidNonWhitelisted (→ 400).
        const serverPayload: Partial<accessibilityApi.AccessibilityPreferences> = {
          high_contrast: newPrefs.high_contrast,
          reduce_motion: newPrefs.reduce_motion,
          large_text: newPrefs.large_text,
          screen_reader_optimized: newPrefs.screen_reader_optimized,
        };
        await accessibilityApi.upsertAccessibilityPreferences(serverPayload);
        await logAuditEvent({
          userId: profile.id,
          tenantId: profile.tenant_id,
          action: 'accessibility_preferences.updated',
          entityType: 'accessibility_preferences',
          details: { updates: Object.keys(updates) },
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['accessibility-preferences'] });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Failed to update preferences',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    },
  });

  return {
    preferences,
    isLoading,
    error,
    updatePreference: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
}
