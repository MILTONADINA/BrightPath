/**
 * Hook for RBAC visibility checks
 * Wraps visibility helper functions for React components
 */

import { useAuth } from "@/contexts/AuthContext";
import {
  hasSchoolContext,
  hasTenantContext,
  hasOrganizationContext,
  hasPlatformContext,
  getVisibilityFlags,
  getDefaultRedirectPath,
  type VisibilityFlags,
} from "@/lib/rbac/visibility";

export function useVisibility() {
  const { profile, roles: authRoles } = useAuth();

  // Extract role strings from AuthContext's UserRole[] structure
  const roleStrings = (authRoles || []).map((r: { role: string }) => r.role);

  return {
    hasSchoolContext: hasSchoolContext(profile, roleStrings),
    hasTenantContext: hasTenantContext(profile),
    hasOrganizationContext: hasOrganizationContext(profile, roleStrings),
    hasPlatformContext: hasPlatformContext(profile, roleStrings),
    visibilityFlags: getVisibilityFlags(profile, roleStrings),
    defaultRedirectPath: getDefaultRedirectPath(profile, roleStrings),
  };
}

export type { VisibilityFlags };
