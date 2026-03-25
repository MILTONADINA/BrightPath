/**
 * Hook for filtering navigation items based on feature access
 * Ensures unavailable features are hidden from navigation
 */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCapabilities } from "./useCapabilities";
import { useEntitlements } from "./useEntitlements";

export interface FilteredNavItem {
  title: string;
  href: string;
  icon?: string;
  featureKey?: string;
  requiredRoles?: string[];
}

export function useFilteredNavigation(items: FilteredNavItem[]) {
  const { canAccessRoute, canUseFeature } = useCapabilities();
  // useEntitlements() called for side effects (context registration)
  useEntitlements();

  // Check feature access for all items with featureKey
  const featureChecks = useQuery({
    queryKey: ["navigation-feature-checks", items.map(i => i.featureKey).filter(Boolean)],
    queryFn: async () => {
      const checks: Record<string, boolean> = {};

      for (const item of items) {
        if (item.featureKey) {
          // Check both role capability and plan entitlement
          const hasCapability = await canUseFeature(item.featureKey);
          checks[item.featureKey] = hasCapability;
        }
      }

      return checks;
    },
    enabled: items.some(i => !!i.featureKey),
    staleTime: 60000, // Cache for 1 minute
  });

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Check route access capability
      if (!canAccessRoute(item.href)) {
        return false;
      }

      // Check feature access if featureKey specified
      if (item.featureKey) {
        const hasAccess = featureChecks.data?.[item.featureKey] ?? false;
        // Hide item if feature is not available
        return hasAccess;
      }

      return true;
    });
  }, [items, canAccessRoute, featureChecks.data]);

  return {
    items: filteredItems,
    isLoading: featureChecks.isLoading,
  };
}

