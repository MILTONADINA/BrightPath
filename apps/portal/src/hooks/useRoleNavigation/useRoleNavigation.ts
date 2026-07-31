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

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription: _subscription } = useEntitlements(); // Reserved for plan-based nav filtering

  const primaryRole = useMemo(() => {
    // Determine primary role based on hierarchy
    const roleHierarchy: Record<string, number> = {
      platform_admin: 100,
      vendor: 100,
      owner: 90,
      org_admin: 85,
      admin: 80,
      principal: 70,
      // University hierarchy
      vice_chancellor: 95,
      dean: 75,
      department_chair: 65,
      registrar: 60,
      lecturer: 45,
      // TVET hierarchy
      tvet_principal: 95,
      tvet_hod: 65,
      industrial_liaison: 60,
      tvet_instructor: 45,
      workshop_supervisor: 55,
      // Support roles
      security_officer: 50,
      exam_officer: 60,
      hod: 60,
      nurse: 50,
      counselor: 50,
      finance: 50,
      teacher: 40,
      parent: 20,
      student: 10,
    };

    const highest = roles.reduce(
      (max, r) => {
        const level = roleHierarchy[r.role] || 0;
        return level > max.level ? { role: r.role, level } : max;
      },
      { role: "", level: 0 }
    );

    return highest.role;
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
