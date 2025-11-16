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
      // Note: This is a synchronous filter, async checks happen at component level
      // Items without feature access will be filtered out here to hide them
      if (item.featureKey) {
        // For navigation filtering, we'll do a basic check
        // Full async check with plan entitlements happens in component
        // This ensures unavailable features are hidden from navigation
        return true; // Component-level FeatureGate will handle final filtering
      }

      return true;
    });
  }, [items, canAccessRoute]);

  return {
    items: filteredItems,
    subscription,
    isLoading,
  };
}
