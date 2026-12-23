/**
 * Capabilities Hook
 * Maps roles to allowed routes, features, and actions
 * Single source of truth for role-based UI visibility
 */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchHodCapabilities } from "@/lib/api/hod";
import { useEntitlements } from "../useEntitlements";
import type { RoleCapabilities } from "./types";
import { capabilityRouteOwnsPath, isUniversalAuthenticatedRoute, ROLE_CAPABILITIES } from "./capability-route-policy";
import { useCapabilityProjection } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { grantHomeRoute, isGrantOnlyRoute, routeAdmittedByGrant } from "@/components/navigation/capability-projection/grantRouting";
import { portalRouteInBuild } from '@/routes/release-profile-routes';

export function useCapabilities() {
  const { roles, hasRole, profile } = useAuth();
  const { hasFeature } = useEntitlements();
  const isTeacher = roles.some((role) => role.role === "teacher");
  const delegatedHod = useQuery({
    queryKey: ["hod-capabilities"],
    queryFn: fetchHodCapabilities,
    enabled: isTeacher,
    staleTime: 60_000,
    retry: false,
  });
  // OWNER-GRANT-001 A: a principal with no legacy role may hold live access
  // grants; only the capability projection (never a role label) admits its
  // bound routes. A tenant-less principal may hold a live platform grant beside
  // a role label (INV-AUTHZ-343), so its projection is read too. Other role
  // holders read the shared store without fetching.
  // Tenant-less is read as the root guard reads it: absent, empty or null.
  // FR-009c: the recorded tenant owner accepts an administrator invitation, and
  // ownership is told only by the projection. The label decides whether to ask,
  // never what is admitted.
  const readsProjection = roles.length === 0 || (!!profile && !profile.tenant_id)
    || roles.some((role) => role.role === "school_administrator");
  const projection = useCapabilityProjection(readsProjection);

  const capabilities = useMemo(() => {
    const userRoles = [...new Set(roles.map((r) => r.role))];

    const merged: RoleCapabilities = {
      routes: [],
      features: [],
      actions: [],
    };

    userRoles.forEach((role) => {
      const roleCaps = ROLE_CAPABILITIES[role];
      if (roleCaps) {
        merged.routes.push(...roleCaps.routes);
        merged.features.push(...roleCaps.features);
        merged.actions.push(...roleCaps.actions);
      }
    });

    if (delegatedHod.data?.verifyGrades) {
      merged.routes.push('/hod/department-grades');
      merged.features.push('verify_department_grades');
      merged.actions.push('verify_department_grades');
    }

    return {
      routes: [...new Set(merged.routes)],
      features: [...new Set(merged.features)],
      actions: [...new Set(merged.actions)],
    };
  }, [roles, delegatedHod.data?.verifyGrades]);

  const canAccessRoute = (route: string): boolean => {
    if (!portalRouteInBuild(route)) return false;
    if (isUniversalAuthenticatedRoute(route)) return true;
    if (!isGrantOnlyRoute(route)
      && capabilities.routes.some((allowedRoute) => capabilityRouteOwnsPath(allowedRoute, route))) return true;
    return routeAdmittedByGrant(route, projection);
  };

  const canUseFeature = async (featureKey: string): Promise<boolean> => {
    if (!capabilities.features.includes(featureKey)) {
      return false;
    }
    return await hasFeature(featureKey);
  };

  const canPerformAction = (action: string): boolean => {
    return capabilities.actions.includes(action);
  };

  const selectHomeRoute = (): string => {
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("vendor")) return "/vendor/dashboard";
    if (hasRole("school_owner") || hasRole("owner")) return "/owner/dashboard";
    if (hasRole("org_admin")) return "/org/dashboard";

    if (hasRole("admin") && hasRole("principal")) return "/admin/dashboard";
    if (hasRole("admin") || hasRole("school_admin")) return "/admin/dashboard";
    if (hasRole("principal")) return "/principal/dashboard";

    if (hasRole("vice_chancellor")) return "/university/vc/dashboard";
    if (hasRole("dean")) return "/university/dean/dashboard";
    if (hasRole("department_chair")) return "/university/department-chair/dashboard";
    if (hasRole("registrar")) return "/university/registrar/dashboard";
    if (hasRole("lecturer")) return "/university/lecturer/dashboard";

    if (hasRole("tvet_principal")) return "/tvet/principal/dashboard";
    if (hasRole("hod_tvet")) return "/tvet/hod/dashboard";
    if (hasRole("industrial_liaison")) return "/tvet/liaison/dashboard";
    if (hasRole("instructor") || hasRole("chief_instructor")) return "/tvet/instructor/dashboard";
    if (hasRole("workshop_supervisor")) return "/tvet/workshop/dashboard";

    if (hasRole("security")) return "/security/dashboard";
    if (hasRole("matron")) return "/matron/dashboard";
    if (hasRole("warden")) return "/warden/dashboard";

    if (hasRole("deputy_vice_chancellor")) return "/university/dvc/dashboard";

    if (hasRole("librarian")) return "/librarian/dashboard";
    if (hasRole("bursar")) return "/bursar/dashboard";
    if (hasRole("games_master") || hasRole("patron")) return "/sports/dashboard";
    if (hasRole("lab_technician")) return "/lab/dashboard";
    if (hasRole("transport_officer")) return "/transport/dashboard";
    if (hasRole("maintenance_officer")) return "/maintenance/dashboard";
    if (hasRole("cook")) return "/catering/dashboard";
    if (hasRole("store_keeper")) return "/stores/dashboard";

    if (hasRole("exam_officer")) return "/exam/dashboard";
    if (hasRole("hod")) return "/hod/dashboard";
    if (hasRole("nurse")) return "/nurse/dashboard";
    if (hasRole("counselor")) return "/counselor/dashboard";
    if (hasRole("finance")) return "/finance/dashboard";
    if (hasRole("teacher")) return "/teacher/home";
    if (hasRole("parent")) return "/parent/home";
    if (hasRole("student")) return "/student/home";

    return grantHomeRoute(projection) ?? "/dashboard";
  };

  const getHomeRoute = (): string => {
    const candidate = selectHomeRoute();
    return portalRouteInBuild(candidate) ? candidate : grantHomeRoute(projection) ?? '/dashboard';
  };

  return {
    capabilities,
    canAccessRoute,
    canUseFeature,
    canPerformAction,
    getHomeRoute,
    isCapabilityLoading: (isTeacher && delegatedHod.isLoading) || (readsProjection && projection.status === "loading"),
  };
}
