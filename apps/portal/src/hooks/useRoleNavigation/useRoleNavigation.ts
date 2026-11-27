/**
 * Role-Based Navigation Hook
 * Returns navigation items based on user's capabilities and plan entitlements
 * STRICT: Only returns items the user can access
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { NavItem } from "./types";
import { addPlatformOwnerNavItems } from "./nav-platform-owner";
import { addAdminNavItems } from "./nav-admin";
import { addAcademicNavItems } from "./nav-academic";
import { addSupportNavItems, addFallbackNavItem } from "./nav-support";
import { selectHighestAuthorityRole } from "@/lib/rbac-constants";

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription: _subscription } = useEntitlements(); // Reserved for plan-based nav filtering

  const primaryRole = useMemo(() => {
    return selectHighestAuthorityRole(roles.map(({ role }) => role));
  }, [roles]);

  const navigationItems = useMemo(() => {
    const items: NavItem[] = [];
    const seenRoutes = new Set<string>(); // Track unique routes to avoid duplicates

    // Debug logging
    if (roles.length === 0) {
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn("[useRoleNavigation] User has no roles assigned", {
            userId: profile?.id,
            email: profile?.email,
          });
        })
        .catch(() => {});
    }

    // Helper to add item if route not already added
    const addItem = (item: NavItem) => {
      if (!seenRoutes.has(item.href)) {
        seenRoutes.add(item.href);
        items.push(item);
      }
    };

    addPlatformOwnerNavItems(addItem, canAccessRoute);
    addAdminNavItems(addItem, canAccessRoute);
    addAcademicNavItems(addItem, canAccessRoute);
    addSupportNavItems(addItem, canAccessRoute);
    addFallbackNavItem(addItem, canAccessRoute, items.length);

    // Final warning if still no items
    if (items.length === 0) {
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn(
            "[useRoleNavigation] No navigation items generated",
            {
              rolesCount: roles.length,
              roles: roles.map((r) => r.role),
              primaryRole,
            }
          );
        })
        .catch(() => {});
    }

    return items;
  }, [canAccessRoute, roles, primaryRole, profile?.id, profile?.email]);

  return {
    navigationItems,
    primaryRole,
    homeRoute: getHomeRoute(),
  };
}
