/**
 * Translations Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { Translation } from "@/lib/api/tenant";

export function useTranslations(localeCode?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: translations, isLoading, error } = useQuery({
    queryKey: ["translations", profile?.tenant_id, localeCode],
    // fetchTranslations(language?) derives tenant from the JWT — passing tenant_id
    // leading sent the UUID as the `language` filter and dropped the real localeCode.
    queryFn: async () => { if (!profile?.tenant_id) return []; return tenantApi.fetchTranslations(localeCode); },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (translationData: Omit<tenantApi.Translation, 'id' | 'created_at' | 'updated_at' | 'tenant_id'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "translations");
      const result = await tenantApi.createTranslation(translationData, profile.tenant_id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "translation.created", entityType: "translation", entityId: result?.id, details: { key: translationData.translation_key, locale: translationData.locale_code } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["translations"] }); toast({ title: "Translation added", description: "The translation has been successfully added." }); },
    onError: (error: unknown) => { const message = error instanceof Error ? error.message : 'Failed to add translation'; toast({ title: "Failed to add translation", description: message, variant: "destructive" }); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<tenantApi.Translation> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "translations", id);
      const result = await tenantApi.updateTranslation(id, updates);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "translation.updated", entityType: "translation", entityId: id, details: { updates: Object.keys(updates) } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["translations"] }); toast({ title: "Translation updated", description: "The translation has been successfully updated." }); },
    onError: (error: unknown) => { const message = error instanceof Error ? error.message : 'Failed to update translation'; toast({ title: "Failed to update translation", description: message, variant: "destructive" }); },
  });

  const t = (key: string, fallback?: string): string => { const translation = translations?.find(t => t.translation_key === key); return translation?.translation_value || fallback || key; };

  return { translations: translations || [], isLoading, error, createTranslation: createMutation.mutate, updateTranslation: updateMutation.mutate, isCreating: createMutation.isPending, isUpdating: updateMutation.isPending, t };
}
