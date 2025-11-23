import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface TenantFeatureFlag {
  id: string;
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  rollout_percentage?: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export const useTenantFeatureFlags = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: flags, isLoading } = useQuery({
    queryKey: ["tenant-feature-flags", tenantId],
    queryFn: async () => {
      const query = supabase
        .from("tenant_feature_flags")
        .select("id, tenant_id, feature_key, is_enabled, rollout_percentage, metadata, created_at, updated_at")
        .order("feature_key", { ascending: true });

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TenantFeatureFlag[];
    },
  });

  const toggleFlag = useMutation({
    mutationFn: async ({ id, is_enabled }: { id: string; is_enabled: boolean }) => {
      const { data, error } = await supabase
        .from("tenant_feature_flags")
        .update({ is_enabled })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-feature-flags"] });
      toast({
        title: "Success",
        description: "Feature flag updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to update flag: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const createFlag = useMutation({
    mutationFn: async (flag: Omit<TenantFeatureFlag, "id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("tenant_feature_flags")
        .insert([{ ...flag, metadata: flag.metadata as any }] as any)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-feature-flags"] });
      toast({
        title: "Success",
        description: "Feature flag created",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to create flag: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  return {
    flags,
    isLoading,
    toggleFlag: toggleFlag.mutate,
    createFlag: createFlag.mutate,
  };
};
