/**
 * Translations Hook
 * Manages multi-language translations
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface Translation {
  id: string;
  tenant_id: string;
  translation_key: string;
  locale_code: string;
  translation_value: string;
  context: string | null;
  created_at: string;
  updated_at: string;
}

export function useTranslations(localeCode?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: translations, isLoading } = useQuery({
    queryKey: ["translations", profile?.tenant_id, localeCode],
    queryFn: async () => {
      let query = supabase
        .from("translations")
        .select("id, tenant_id, translation_key, locale_code, translation_value, context, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id ?? "");

      if (localeCode) {
        query = query.eq("locale_code", localeCode);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as Translation[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (translationData: Omit<Translation, 'id' | 'created_at' | 'updated_at' | 'tenant_id'>) => {
      const { data, error } = await supabase
        .from("translations")
        .insert({
          ...translationData,
          tenant_id: profile?.tenant_id ?? "",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["translations"] });
      toast({
        title: "Translation added",
        description: "The translation has been successfully added.",
      });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to add translation';
      toast({
        title: "Failed to add translation",
        description: message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Translation> & { id: string }) => {
      const { error } = await supabase
        .from("translations")
        .update(updates)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["translations"] });
      toast({
        title: "Translation updated",
        description: "The translation has been successfully updated.",
      });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to update translation';
      toast({
        title: "Failed to update translation",
        description: message,
        variant: "destructive",
      });
    },
  });

  // Helper to get a specific translation
  const t = (key: string, fallback?: string): string => {
    const translation = translations?.find(t => t.translation_key === key);
    return translation?.translation_value || fallback || key;
  };

  return {
    translations: translations || [],
    isLoading,
    createTranslation: createMutation.mutate,
    updateTranslation: updateMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    t, // Translation helper function
  };
}
