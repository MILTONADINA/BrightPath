import { useQuery } from "@tanstack/react-query";
import { featureFlags } from "@/lib/featureFlags";

type FeatureFlagKey =
  | "per_schema_isolation"
  | "entitlements_v1"
  | "otp_signup"
  | "platform_console"
  | "networks_flow"
  | "payments_skeleton"
  | "consents_enforcement"
  | "payments_webhooks"
  | "offline_packs"
  | "analytics_kpis"
  | "multilingual_packs"
  | "realtime-messaging"
  | "advanced-analytics"
  | "bulk-sms"
  | "mobile-money-payments"
  | "parent-portal";

export function useFeatureFlag(key: FeatureFlagKey) {
  return useQuery({
    queryKey: ["feature-flag", key],
    queryFn: () => featureFlags.isEnabled(key),
    staleTime: 60000, // 1 minute
    gcTime: 300000, // 5 minutes
  });
}

import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useFeatureFlags() {
  return useQuery({
    queryKey: ["platform-feature-flags"],
    queryFn: () => featureFlags.getAll(),
  });
}

export function useToggleFeatureFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: FeatureFlagKey; value: boolean }) =>
      featureFlags.toggle(key, value),
    onSuccess: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-feature-flags"] }),
        queryClient.invalidateQueries({ queryKey: ["feature-flag"] }),
      ]);
    },
  });
}
