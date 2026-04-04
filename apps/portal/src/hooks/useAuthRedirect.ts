/**
 * Complex role-based redirect logic for the Auth page
 * Extracted from Auth.tsx for component size management
 */

import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { prodConsole } from "@/lib/production-logger";

export function useAuthRedirect() {
  const { user, hasRole, isLoading, roles, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [showRedirectMessage, setShowRedirectMessage] = useState(false);

  useEffect(() => {
    if (isLoading || !user) {
      if (isLoading) prodConsole.log("[Auth] Loading state...");
      return;
    }

    // Wait for profile to be loaded
    if (!profile) {
      prodConsole.log("[Auth] Profile not yet loaded, waiting...");
      return;
    }

    // Wait for roles to load for users who have completed onboarding
    const isOnboardingComplete =
      "onboarding_complete" in profile && profile.onboarding_complete === true;
    const hasNoRolesYet = !roles || roles.length === 0;

    if (isOnboardingComplete && hasNoRolesYet) {
      prodConsole.log(
        "[Auth] User has completed onboarding but roles not loaded yet. Waiting..."
      );
      return;
    }

    try {
      setShowRedirectMessage(true);

      prodConsole.log("[Auth] Redirect logic running:", {
        hasRoles: roles?.length > 0,
        rolesCount: roles?.length,
        isOnboardingComplete:
          profile &&
          "onboarding_complete" in profile &&
          profile.onboarding_complete,
        profileTenantId: profile && "tenant_id" in profile && profile.tenant_id,
      });

      const getRedirectPath = () => {
        const s: unknown = location.state || {};
        return typeof s === "object" && s !== null && "from" in s
          ? (s as { from: { pathname: string } }).from.pathname
          : null;
      };

      // PLATFORM ADMIN
      if (hasRole && hasRole("platform_admin")) {
        navigate("/platform/dashboard", { replace: true });
        return;
      }

      // Check if user requires onboarding
      const requiresOnboarding =
        hasRole &&
        (hasRole("school_admin") ||
          hasRole("admin") ||
          hasRole("school_owner") ||
          hasRole("owner"));

      const isComplete = profile
        ? "onboarding_complete" in profile &&
          profile.onboarding_complete === true
        : false;

      const hasTenantId = profile
        ? "tenant_id" in profile && !!profile.tenant_id
        : false;

      // If the user has a tenant_id (created during signup), send them to
      // the admin dashboard even if onboarding_complete is false.
      // The SetupChecklist on the dashboard guides them through remaining steps.
      if (requiresOnboarding && !isComplete && !hasTenantId) {
        prodConsole.log("[Auth] Redirecting to setup-required (no tenant_id)");
        navigate("/setup-required", { replace: true });
        return;
      }

      // Owner redirect — users with tenant_id go to admin dashboard
      if (hasRole && (hasRole("school_owner") || hasRole("owner"))) {
        navigate("/admin/dashboard", { replace: true });
        return;
      }

      // Handle "from" redirect
      const from = getRedirectPath();
      if (from && !from.includes("/auth") && !from.includes("/login")) {
        navigate(from, { replace: true });
        return;
      }

      // Role-based redirects
      if (hasRole && hasRole("school_admin")) {
        navigate("/school-admin/dashboard", { replace: true });
      } else if (hasRole && hasRole("admin")) {
        navigate("/admin/dashboard", { replace: true });
      } else if (hasRole && hasRole("principal")) {
        navigate("/principal/dashboard", { replace: true });
      } else if (
        hasRole &&
        (hasRole("finance_officer") || hasRole("finance"))
      ) {
        navigate("/finance/dashboard", { replace: true });
      } else if (hasRole && hasRole("teacher")) {
        navigate("/teacher/home", { replace: true });
      } else if (hasRole && hasRole("exam_officer")) {
        navigate("/teacher/home", { replace: true });
      } else if (
        hasRole &&
        (hasRole("head_of_department") || hasRole("hod"))
      ) {
        navigate("/teacher/home", { replace: true });
      } else if (hasRole && hasRole("student")) {
        navigate("/student/home", { replace: true });
      } else if (hasRole && hasRole("parent")) {
        navigate("/parent/home", { replace: true });
      } else if (hasTenantId) {
        // User has a tenant_id but no recognized portal role — send to admin dashboard.
        // The dashboard's SetupChecklist will guide them through remaining setup.
        prodConsole.log(
          "[Auth] No roles matched but user has tenant_id, redirecting to admin dashboard"
        );
        navigate("/admin/dashboard", { replace: true });
      } else {
        prodConsole.log(
          "[Auth] No roles matched and no tenant_id, defaulting to setup-required"
        );
        navigate("/setup-required", { replace: true });
      }
    } catch (error) {
      prodConsole.error("[Auth] Navigation/Redirect error:", error);
      setTimeout(() => {
        toast({
          title: "Navigation Error",
          description: "Unable to navigate. Please refresh the page.",
          variant: "destructive",
        });
      }, 0);
    }
  }, [user, isLoading, roles, hasRole, navigate, location.state, toast, profile]);

  return { user, isLoading, showRedirectMessage };
}
