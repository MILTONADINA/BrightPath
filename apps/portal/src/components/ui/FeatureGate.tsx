/**
 * Feature Gate Component (Standard)
 *
 * Single source of truth for feature and action-based access control.
 * Combines role-based and subscription plan-based checks.
 *
 * Key principles:
 * - Hides elements when access denied (default fallback={null})
 * - Never shows "upgrade required" messages in UI
 * - Checks both role capabilities and plan entitlements
 *
 * @example
 * // Check feature access (role + plan)
 * <FeatureGate featureKey="student_management">
 *   <StudentList />
 * </FeatureGate>
 *
 * @example
 * // Check action permission (role only)
 * <FeatureGate action="create_invoices">
 *   <Button>Create Invoice</Button>
 * </FeatureGate>
 *
 * @example
 * // Check permission from FEATURE_PERMISSIONS (legacy support)
 * <FeatureGate permission="manage_students">
 *   <StudentManagement />
 * </FeatureGate>
 *
 * @deprecated Use this component instead of:
 * - UnifiedFeatureGate (deprecated - shows upgrade CTAs)
 * - PlanGate (deprecated - shows upgrade CTAs)
 * - FeatureGuard (deprecated - plan only)
 * - ProtectedFeature (deprecated - role only, use permission prop)
 */

import { ReactNode, useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useAuth } from "@/contexts/AuthContext";
import { FEATURE_PERMISSIONS } from "@/lib/rbac";

interface FeatureGateProps {
  /** Feature key to check (checked against role capabilities + plan entitlements) */
  featureKey?: string;
  /** Action to check (checked against role capabilities only) */
  action?: string;
  /** Permission from the canonical role allowlist. */
  permission?: keyof typeof FEATURE_PERMISSIONS;
  /** Content to render if access granted */
  children: ReactNode;
  /** Content to render if access denied (default: null = hide element) */
  fallback?: ReactNode;
  /** Loading state UI (default: spinner) */
  loading?: ReactNode;
}

export function FeatureGate({
  featureKey,
  action,
  permission,
  children,
  fallback = null,
  loading = <CircularProgress size={16} aria-label="Loading" />,
}: FeatureGateProps) {
  const { canUseFeature, canPerformAction } = useCapabilities();
  const { roles } = useAuth();
  const permissionAllowed = permission
    ? roles.some(({ role }) => (FEATURE_PERMISSIONS[permission] ?? []).includes(role))
    : false;
  const [isAllowed, setIsAllowed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkAccess() {
      setChecking(true);

      try {
        // Feature check (role + plan)
        if (featureKey) {
          const allowed = await canUseFeature(featureKey);
          setIsAllowed(allowed);
        }
        // Action check (role only)
        else if (action) {
          const allowed = canPerformAction(action);
          setIsAllowed(allowed);
        }
        else if (permission) {
          setIsAllowed(permissionAllowed);
        }
        // No checks specified - preserve the documented wrapper behavior.
        else {
          setIsAllowed(true);
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Feature gate check failed:", error);
        setIsAllowed(false);
      } finally {
        setChecking(false);
      }
    }

    void checkAccess(); // checkAccess catches its own errors
  }, [featureKey, action, permission, permissionAllowed, canUseFeature, canPerformAction]);

  if (checking) {
    return <>{loading}</>;
  }

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
