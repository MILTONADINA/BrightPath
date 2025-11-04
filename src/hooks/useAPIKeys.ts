import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface APIKey {
  id: string;
  tenant_id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  rate_limit: number;
  expires_at?: string;
  last_used_at?: string;
  is_active: boolean;
  created_at: string;
}

export function useAPIKeys() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: apiKeys, isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys" as any)
        .select("id, tenant_id, name, key_prefix, permissions, rate_limit, expires_at, last_used_at, is_active, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as APIKey[];
    },
  });

  const createAPIKey = useMutation({
    mutationFn: async (params: {
      name: string;
      permissions: string[];
      rate_limit?: number;
      expires_at?: string;
    }) => {
      const { data, error } = await supabase
        .from("api_keys" as any)
        .insert([params])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({
        title: "API Key Created",
        description: "Save the key securely, it won't be shown again",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error creating API key",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const revokeAPIKey = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("api_keys" as any)
        .update({ is_active: false })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({
        title: "API Key Revoked",
        description: "The API key has been deactivated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error revoking API key",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    apiKeys,
    isLoading,
    createAPIKey: createAPIKey.mutate,
    revokeAPIKey: revokeAPIKey.mutate,
  };
}
