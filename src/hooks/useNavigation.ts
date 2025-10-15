/**
 * Navigation Hook with Entitlements
 * Filters navigation items based on plan access
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useQuery } from "@tanstack/react-query";

export interface NavItem {
  title: string;
  href: string;
  icon?: string;
  featureKey?: string;
  requiredRoles?: string[];
}

export function useNavigation(items: NavItem[]) {
  const { profile } = useAuth();
  const { planInfo, hasFeature } = useEntitlements();

  const { data: userRoles } = useQuery({
    queryKey: ["user-roles", profile?.id],
    queryFn: async () => {
      // This would fetch user roles from the database
      // For now, return empty array (will be implemented)
      return [];
    },
    enabled: !!profile?.id,
  });

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Check feature access
      if (item.featureKey && planInfo) {
        const featureEnabled = planInfo.features[item.featureKey];
        if (!featureEnabled) return false;
      }

      // Check role requirements (placeholder for now)
      if (item.requiredRoles && item.requiredRoles.length > 0) {
        // Role check would go here
        // For now, allow all
      }

      return true;
    });
  }, [items, planInfo, userRoles]);

  return {
    items: filteredItems,
    planInfo,
    isLoading: !planInfo,
  };
}
