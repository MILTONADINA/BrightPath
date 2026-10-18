/**
 * API Keys hooks
 */

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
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
