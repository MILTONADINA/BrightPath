/**
 * Locale Preferences Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import i18n, { activateLanguage } from "@/i18n/config";

export type { LocalePreference, SupportedLocale } from "@/lib/api/tenant";

/** Both the activation failure and the failed rollback (AggregateError shape; ES2021 is outside the build lib). */
class LocaleRollbackError extends Error {
  readonly errors: unknown[];
  constructor(errors: unknown[], message: string) {
    super(message);
    this.name = "AggregateError";
    this.errors = errors;
  }
}

export function useLocale() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const localesQuery = useQuery({
    queryKey: ["supported-locales", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) return []; return tenantApi.fetchSupportedLocales(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
  });

  const preferenceQuery = useQuery({
    queryKey: ["locale-preference", profile?.id],
    queryFn: async () => { if (!profile?.id) return null; return tenantApi.fetchUserLocalePreference(profile.id); },
    enabled: !!profile?.id,
  });
  const { data: supportedLocales, error: localesError } = localesQuery;
  const { data: userPreference, error: preferenceError } = preferenceQuery;

  const updateMutation = useMutation({
    mutationFn: async (preferences: Partial<tenantApi.LocalePreference>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "locale_preferences");
      const previousLocale = userPreference?.locale_code ?? i18n.resolvedLanguage ?? "en";
      const result = await tenantApi.updateUserLocalePreference(profile.id, profile.tenant_id, preferences);
      if (preferences.locale_code) {
        try {
          await activateLanguage(preferences.locale_code);
        } catch (activationError) {
          try {
            await tenantApi.updateUserLocalePreference(profile.id, profile.tenant_id, {
              locale_code: previousLocale,
            });
            await activateLanguage(previousLocale);
          } catch (rollbackError) {
            throw new LocaleRollbackError(
              [activationError, rollbackError],
              "Language activation failed and the saved preference could not be rolled back",
            );
          }
          throw activationError;
        }
      }
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "locale_preference.updated", entityType: "locale_preference", details: { locale: preferences.locale_code } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["locale-preference"] }); toast({ title: "Preferences updated", description: "Your locale preferences have been saved." }); },
    onError: (error: unknown) => { toast({ title: "Failed to update preferences", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  const currentLocale = userPreference?.locale_code ?? (
    preferenceQuery.isSuccess &&
    userPreference === null &&
    localesQuery.isSuccess
      ? supportedLocales?.find((locale) => locale.is_default)?.locale_code
      : undefined
  );
  const retry = () => {
    void localesQuery.refetch();
    void preferenceQuery.refetch();
  };

  return {
    supportedLocales: supportedLocales || [], userPreference, currentLocale,
    isLoading: localesQuery.isLoading || preferenceQuery.isLoading,
    error: localesError ?? preferenceError, retry,
    updatePreference: updateMutation.mutate,
    updatePreferenceAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}
