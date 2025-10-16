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
  const { subscription, hasFeature, isLoading } = useEntitlements();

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
      if (item.featureKey && subscription) {
        // Feature check would go here (async)
        // For now, allow all with feature keys
      }

      // Check role requirements (placeholder for now)
      if (item.requiredRoles && item.requiredRoles.length > 0) {
        // Role check would go here
        // For now, allow all
      }

      return true;
    });
  }, [items, subscription, userRoles]);

  return {
    items: filteredItems,
    subscription,
    isLoading,
  };
}
