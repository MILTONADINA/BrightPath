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
import { ADMIN_ROLES } from "./roles-admin";
import { ACADEMIC_ROLES } from "./roles-academic";
import { TERTIARY_ROLES } from "./roles-tertiary";
import { SUPPORT_ROLES } from "./roles-support";
import { EXTENDED_ROLES } from "./roles-extended";

const ROLE_CAPABILITIES: Record<string, RoleCapabilities> = {
  ...ADMIN_ROLES,
  ...ACADEMIC_ROLES,
  ...TERTIARY_ROLES,
  ...SUPPORT_ROLES,
  ...EXTENDED_ROLES,
};

export function useCapabilities() {
  const { roles, hasRole } = useAuth();
  const { hasFeature } = useEntitlements();
  const isTeacher = roles.some((role) => role.role === "teacher");
  const delegatedHod = useQuery({
    queryKey: ["hod-capabilities"],
    queryFn: fetchHodCapabilities,
    enabled: isTeacher,
    staleTime: 60_000,
    retry: false,
  });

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
    const normalizedRoute = route.replace(/\/+$/, '') || '/';
    return capabilities.routes.some((allowedRoute) => {
      const normalizedAllowed = allowedRoute.replace(/\/+$/, '') || '/';
      if (normalizedRoute === normalizedAllowed) return true;
      if (normalizedRoute.startsWith(normalizedAllowed + '/')) return true;
      return false;
    });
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

  const getHomeRoute = (): string => {
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("vendor")) return "/platform-admin/subscriptions";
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
    if (hasRole("tvet_instructor")) return "/tvet/instructor/dashboard";
    if (hasRole("workshop_supervisor")) return "/tvet/workshop/dashboard";

    if (hasRole("security_officer")) return "/security/dashboard";
    if (hasRole("matron")) return "/matron/dashboard";
    if (hasRole("warden")) return "/warden/dashboard";

    if (hasRole("dvc")) return "/university/dvc/dashboard";

    if (hasRole("librarian")) return "/librarian/dashboard";
    if (hasRole("bursar")) return "/bursar/dashboard";
    if (hasRole("alumni_officer")) return "/alumni/dashboard";
    if (hasRole("sports_coach")) return "/sports/dashboard";
    if (hasRole("lab_technician")) return "/lab/dashboard";
    if (hasRole("transport_officer")) return "/transport/dashboard";
    if (hasRole("procurement_officer")) return "/procurement/dashboard";
    if (hasRole("maintenance_officer")) return "/maintenance/dashboard";
    if (hasRole("catering_manager")) return "/catering/dashboard";
    if (hasRole("it_support")) return "/it/dashboard";
    if (hasRole("store_keeper")) return "/stores/dashboard";

    if (hasRole("exam_officer")) return "/exam/dashboard";
    if (hasRole("hod")) return "/hod/dashboard";
    if (hasRole("nurse")) return "/nurse/dashboard";
    if (hasRole("counselor")) return "/counselor/dashboard";
    if (hasRole("finance")) return "/finance/dashboard";
    if (hasRole("teacher")) return "/teacher/home";
    if (hasRole("parent")) return "/parent/home";
    if (hasRole("student")) return "/student/home";

    return "/dashboard";
  };

  return {
    capabilities,
    canAccessRoute,
    canUseFeature,
    canPerformAction,
    getHomeRoute,
    isCapabilityLoading: isTeacher && delegatedHod.isLoading,
  };
}
