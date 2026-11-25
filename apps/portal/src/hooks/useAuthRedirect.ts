/**
 * Complex role-based redirect logic for the Auth page
 * Extracted from Auth.tsx for component size management
 */

import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { prodConsole } from "@/lib/production-logger";
import { isMfaRequired } from "@/lib/web-session/mfa-requirement";
import { useCapabilityProjection } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { grantHomeRoute } from "@/components/navigation/capability-projection/grantRouting";

/** @param holdForMfa US-05.4: no redirect while the two-step sign-in is open. */
export function useAuthRedirect(holdForMfa = false) {
  const { user, hasRole, isLoading, roles, profile, refreshUserData } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [showRedirectMessage, setShowRedirectMessage] = useState(false);
  // Track how long we've been waiting for profile/roles to settle
  const [profileWaitExpired, setProfileWaitExpired] = useState(false);
  // OWNER-GRANT-001 A: with no legacy role, live access grants (projected by
  // GET /me/capabilities, never a role label) decide the landing route.
  const noLegacyRoles = !roles || roles.length === 0;
  const projection = useCapabilityProjection(noLegacyRoles);

  // Give profile + roles up to 6 seconds to load before we make redirect decisions
  // with incomplete data. This prevents premature /setup-required redirects.
  useEffect(() => {
    if (isLoading || !user) {
      setProfileWaitExpired(false);
      return;
    }
    // If profile is already loaded, no need for timeout
    if (profile) return;

    const timeoutId = setTimeout(() => {
      prodConsole.warn("[Auth] Profile wait expired after 6s, proceeding with available data");
      setProfileWaitExpired(true);
    }, 6000);

    return () => clearTimeout(timeoutId);
  }, [isLoading, user, profile]);

  useEffect(() => {
    if (holdForMfa) return;
    if (isLoading || !user) {
      if (isLoading) prodConsole.log("[Auth] Loading state...");
      return;
    }
    // Feature 42 FR-001: the MFA ceremony page owns navigation until MFA is done.
    if (isMfaRequired()) return;

    // Wait for profile to be loaded (with timeout fallback)
    if (!profile && !profileWaitExpired) {
      prodConsole.log("[Auth] Profile not yet loaded, waiting...");
      return;
    }

    // isLoading remains true while the bounded role fetch/retries run. Once it
    // is false, an empty role list is settled state, not a reason to leave the
    // user spinning forever on the sign-in page. SetupRequired has a dedicated
    // tenant-without-roles diagnosis with recovery/support actions.
    const hasTenantId = profile
      ? "tenant_id" in profile && !!profile.tenant_id
      : false;
    const isOnboardingComplete =
      profile && "onboarding_complete" in profile && profile.onboarding_complete === true;
    const hasNoRolesYet = !roles || roles.length === 0;

    if ((isOnboardingComplete || hasTenantId) && hasNoRolesYet) {
      if (projection.status === "loading") return; // grants not known yet
      const grantHome = grantHomeRoute(projection);
      if (grantHome) {
        setShowRedirectMessage(true);
        void navigate(grantHome, { replace: true }); // void: router navigation does not reject unhandled
        return;
      }
      prodConsole.warn(
        "[Auth] Role loading settled empty for a tenant user; opening account diagnosis"
      );
      setShowRedirectMessage(true);
      void navigate("/setup-required", { replace: true }); // void: router navigation does not reject unhandled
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
        void navigate("/platform-admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
        return;
      }

      if (hasRole && hasRole("org_admin")) {
        void navigate("/org/dashboard", { replace: true }); // void: router navigation does not reject unhandled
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
        void navigate("/setup-required", { replace: true }); // void: router navigation does not reject unhandled
        return;
      }

      // Owner redirect — users with tenant_id go to admin dashboard
      if (hasRole && (hasRole("school_owner") || hasRole("owner"))) {
        void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
        return;
      }

      // Handle "from" redirect
      const from = getRedirectPath();
      if (from && !from.includes("/auth") && !from.includes("/login")) {
        void navigate(from, { replace: true }); // void: router navigation does not reject unhandled
        return;
      }

      // Role-based redirects
      // (school_admin normalizes to admin upstream, so this branch is latent;
      // point it at the real admin dashboard so it is never a dead-end.)
      if (hasRole && hasRole("school_admin")) {
        void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("admin")) {
        void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("principal")) {
        void navigate("/principal/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("university_bursar")) {
        void navigate("/finance/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("bursar")) {
        void navigate("/bursar/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (
        hasRole &&
        (hasRole("finance_officer") || hasRole("finance"))
      ) {
        void navigate("/finance/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (
        hasRole &&
        (hasRole("chief_instructor") ||
          hasRole("instructor") ||
          hasRole("tvet_instructor"))
      ) {
        void navigate("/tvet/instructor/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("teacher")) {
        void navigate("/teacher/home", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("exam_officer")) {
        void navigate("/teacher/home", { replace: true }); // void: router navigation does not reject unhandled
      } else if (
        hasRole &&
        (hasRole("head_of_department") || hasRole("hod"))
      ) {
        void navigate("/teacher/home", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("student")) {
        void navigate("/student/home", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasRole && hasRole("parent")) {
        void navigate("/parent/home", { replace: true }); // void: router navigation does not reject unhandled
      } else if (hasTenantId) {
        // User has a tenant_id but no recognized portal role — send to admin dashboard.
        // The dashboard's SetupChecklist will guide them through remaining setup.
        prodConsole.log(
          "[Auth] No roles matched but user has tenant_id, redirecting to admin dashboard"
        );
        void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
      } else {
        prodConsole.log(
          "[Auth] No roles matched and no tenant_id, defaulting to setup-required"
        );
        void navigate("/setup-required", { replace: true }); // void: router navigation does not reject unhandled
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
  }, [holdForMfa, user, isLoading, roles, hasRole, navigate, location.state, toast, profile, profileWaitExpired, projection]);

  // refreshUserData: the sign-in challenge reloads the aal1-refused profile/roles.
  return { user, isLoading, showRedirectMessage, refreshUserData };
}
