/**
 * Role-Based Navigation Hook
 * Returns navigation items based on user's capabilities and plan entitlements
 * STRICT: Only returns items the user can access
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { CanAccessRouteFn, NavItem } from "./types";
import { addPlatformOwnerNavItems } from "./nav-platform-owner";
import { addAdminNavItems } from "./nav-admin";
import { addAcademicNavItems } from "./nav-academic";
import { addSupportNavItems, addFallbackNavItem } from "./nav-support";
import { addBoundScreenNavItems } from "./nav-bound-screens";
import { selectHighestAuthorityRole } from "@/lib/rbac-constants";
import { currentBuildMode } from "@/routes/release-profile-routes";
import { navigationEntryInBuild } from "@/routes/release-profile-families";
import { declaredEntryInRelease, teacherOnlyMenu } from "@/components/navigation/capability-projection/teacherEntries";

/**
 * The candidate navigation for a principal, without duplicates. Feature 13
 * FR-003: an entry that opens a specialist department-family screen is left
 * out of a release build unless the release profile enables its family.
 */
export function buildNavigationItems(
  canAccessRoute: CanAccessRouteFn,
  mode: string = currentBuildMode(),
  teacherOnly = false,
): NavItem[] {
  const items: NavItem[] = [];
  const seenRoutes = new Set<string>(); // Track unique routes to avoid duplicates
  const addItem = (item: NavItem) => {
    if (!navigationEntryInBuild(item.href, mode)) return;
    // Candidates only: filterNavigation withholds teaching entries for everyone.
    if (teacherOnly && !declaredEntryInRelease(item.href, { mode, teacherOnly })) return;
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
  addBoundScreenNavItems(addItem, canAccessRoute);
  return items;
}

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription: _subscription } = useEntitlements(); // Reserved for plan-based nav filtering

  const primaryRole = useMemo(() => {
    return selectHighestAuthorityRole(roles.map(({ role }) => role));
  }, [roles]);

  const navigationItems = useMemo(() => {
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

    const items = buildNavigationItems(canAccessRoute, currentBuildMode(), teacherOnlyMenu(roles));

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
