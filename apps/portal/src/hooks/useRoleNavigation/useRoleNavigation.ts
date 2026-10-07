/**
 * Role-Based Navigation Hook
 * Returns navigation items based on user's capabilities and plan entitlements
 * STRICT: Only returns items the user can access
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useReleaseAdmission } from "@/hooks/useReleaseAdmission";
import type { NavItem } from "./types";
import { addPlatformOwnerNavItems } from "./nav-platform-owner";
import { addAdminNavItems } from "./nav-admin";
import { addAcademicNavItems } from "./nav-academic";
import { addSupportNavItems, addFallbackNavItem } from "./nav-support";
import { selectHighestAuthorityRole } from "@/lib/rbac-constants";

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  // Groups are gated on what the user's ROLES allow; the release filters the
  // items inside them (INV-AUTHZ-034), so a module is listed once the release
  // admits it whether or not the role's dashboard is also admitted.
  const { canAccessRouteByRole: canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription: _subscription } = useEntitlements(); // Reserved for plan-based nav filtering
  // INV-AUTHZ-034: inert (admits everything, calls no hook) unless this build
  // enables profile-driven navigation.
  const release = useReleaseAdmission();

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

    // The builders above gate each GROUP on one route and then add its children
    // unconditionally, so a child the release does not admit would still be
    // listed. Filter every item by its own route (INV-AUTHZ-034).
    return items.filter((item) => release.admits(item.href));
  }, [canAccessRoute, release, roles, primaryRole, profile?.id, profile?.email]);

  return {
    navigationItems,
    primaryRole,
    homeRoute: getHomeRoute(),
  };
}
