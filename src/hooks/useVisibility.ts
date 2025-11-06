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
  type UserProfile,
  type VisibilityFlags,
} from "@/lib/rbac/visibility";

export function useVisibility() {
  const { profile } = useAuth();

  // Map auth profile to UserProfile with roles from any source
  const userProfile: UserProfile | null = profile
    ? ({
        ...profile,
        roles: (profile as { roles?: string[] }).roles || [],
      } as unknown as UserProfile)
    : null;

  return {
    hasSchoolContext: hasSchoolContext(userProfile),
    hasTenantContext: hasTenantContext(userProfile),
    hasOrganizationContext: hasOrganizationContext(userProfile),
    hasPlatformContext: hasPlatformContext(userProfile),
    visibilityFlags: getVisibilityFlags(userProfile),
    defaultRedirectPath: getDefaultRedirectPath(userProfile),
  };
}

export type { VisibilityFlags };
