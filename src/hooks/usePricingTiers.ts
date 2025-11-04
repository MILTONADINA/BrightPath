/**
 * Hook to fetch pricing tiers from database
 * Replaces hard-coded pricing with dynamic configuration
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";

export interface PricingTier {
  id: string;
  name: string;
  display_name: string;
  price_monthly: number;
  price_annual: number | null;
  currency: string;
  max_students: number | null;
  features: string[];
  is_active: boolean;
  display_order: number;
}

export function usePricingTiers() {
  return useQuery({
    queryKey: ["pricing-tiers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pricing_tiers")
        .select(`
          id,
          name,
          display_name,
          price_monthly,
          price_annual,
          features,
          max_students,
          currency,
          is_active,
          display_order,
          created_at,
          updated_at
        `)
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .limit(20);

      if (error) throw error;
      return data || [];
    },
    staleTime: 0, // Always fetch fresh data
    refetchOnMount: true,
  });
}
