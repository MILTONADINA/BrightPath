/**
 * Hook to fetch pricing tiers from database
 * Replaces hard-coded pricing with dynamic configuration
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) throw error;
      
      return (data || []).map(tier => ({
        ...tier,
        features: Array.isArray(tier.features) ? tier.features : []
      })) as PricingTier[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
