import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import * as authApi from "@/lib/api/auth";

// Re-export types from API
export type { ValidationRules } from "@/lib/api/analytics";

export function useValidationRules() {
  return useQuery({
    queryKey: ["validation-rules"],
    queryFn: async () => {
      return analyticsApi.fetchValidationRules();
    },
  });
}

export function useUpdateValidationRules() {
  return async (rules: analyticsApi.ValidationRules) => {
    const user = await authApi.getCurrentUser();
    if (!user) throw new Error("Not authenticated");

    const profile = await authApi.fetchUserProfile(user.id);
    if (!profile?.tenant_id) throw new Error("Tenant not found");

    await analyticsApi.updateValidationRules(rules, profile.tenant_id);
  };
}
