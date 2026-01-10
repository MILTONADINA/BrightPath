import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function usePlatformPlans() {
  return useQuery({
    queryKey: ["platform-plans"],
    queryFn: async () => {
      // @ts-expect-error - platform schema
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("plan_catalog")
        .select("id, tier_name, display_name, description, monthly_price, annual_price, trial_days, is_active, sort_order, metadata, created_at, updated_at")
        .order("tier_name");

      if (error) throw error;
      return data;
    },
  });
}
