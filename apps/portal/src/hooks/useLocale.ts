/**
 * Locale Preferences Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { LocalePreference, SupportedLocale } from "@/lib/api/tenant";

export function useLocale() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: supportedLocales, error: localesError } = useQuery({
    queryKey: ["supported-locales", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) return []; return tenantApi.fetchSupportedLocales(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
  });

  const { data: userPreference, isLoading, error: preferenceError } = useQuery({
    queryKey: ["locale-preference", profile?.id],
    queryFn: async () => { if (!profile?.id) return null; return tenantApi.fetchUserLocalePreference(profile.id); },
    enabled: !!profile?.id,
  });

  const updateMutation = useMutation({
    mutationFn: async (preferences: Partial<tenantApi.LocalePreference>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "locale_preferences");
      const result = await tenantApi.updateUserLocalePreference(profile.id, profile.tenant_id, preferences);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "locale_preference.updated", entityType: "locale_preference", details: { locale: preferences.locale_code } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["locale-preference"] }); toast({ title: "Preferences updated", description: "Your locale preferences have been saved." }); },
    onError: (error: unknown) => { toast({ title: "Failed to update preferences", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  const currentLocale = userPreference?.locale_code || supportedLocales?.find(l => l.is_default)?.locale_code || 'en';

  return { supportedLocales: supportedLocales || [], userPreference, currentLocale, isLoading, error: localesError ?? preferenceError, updatePreference: updateMutation.mutate, isUpdating: updateMutation.isPending };
}
