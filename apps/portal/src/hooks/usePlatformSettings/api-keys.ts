/**
 * API Keys hooks
 */

import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchApiKeys,
} from "@/lib/api/platform";

const platformApiKeysQuery = {
  queryKey: ["platform-api-keys"] as const,
  queryFn: fetchApiKeys,
  staleTime: 5 * 60 * 1000,
};

export function useApiKeys() {
  const { profile } = useAuth();
  return useQuery({
    ...platformApiKeysQuery,
    queryKey: [...platformApiKeysQuery.queryKey, profile?.tenant_id],
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateApiKey() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (_payload: { name: string; permissions: string[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      throw new Error(
        "Platform API-key issuance is unavailable because no request path authenticates these records",
      );
    },
    onError: (error: Error) => {
      toast.error(`Failed to create key: ${error.message}`);
    },
  });
}

export function useDeleteApiKey() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      void keyId;
      throw new Error("API-key changes are unavailable until server-side credential authentication is implemented");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete key: ${error.message}`);
    },
  });
}

export function useToggleApiKey() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      void keyId;
      throw new Error("API-key changes are unavailable until server-side credential authentication is implemented");
    },
  });
}
