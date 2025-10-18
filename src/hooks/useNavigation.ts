import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useCapabilities } from "@/hooks/useCapabilities";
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
  const { canAccessRoute, canUseFeature } = useCapabilities();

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
      // Check route access capability
      if (!canAccessRoute(item.href)) {
        return false;
      }

      // Check feature access if featureKey specified
      if (item.featureKey && subscription) {
        // Feature check is async but we can use the hook's result
        // This is a simplified sync check - full async check would be in the component
        return true; // Allow for now, component-level check will handle async
      }

      return true;
    });
  }, [items, subscription, userRoles, canAccessRoute]);

  return {
    items: filteredItems,
    subscription,
    isLoading,
  };
}
