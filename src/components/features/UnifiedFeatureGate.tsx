/**
 * Unified Feature Gate Component
 *
 * @deprecated This component is deprecated. Use `FeatureGate` from `@/components/ui/FeatureGate` instead.
 *
 * This component shows upgrade CTAs which violates the design principle of hiding
 * unavailable features. Migration path:
 *
 * Old:
 * <UnifiedFeatureGate featureId="student_management" showUpgradeCTA={true}>
 *   <StudentList />
 * </UnifiedFeatureGate>
 *
 * New:
 * <FeatureGate featureKey="student_management" fallback={null}>
 *   <StudentList />
 * </FeatureGate>
 *
 * @deprecated Use FeatureGate from @/components/ui/FeatureGate instead
 */

import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client.ts";
import { getFeature, isFeatureAllowedForRole, type AppRole } from "@/lib/features/featureRegistry";
import { isPlanFeatureIncluded, type PlanCode } from "@/lib/features/planMatrix";
import { checkQuota } from "@/lib/features/usageTracking";
import { useTenantPlan } from "@/hooks/usePlanGating";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Lock, TrendingUp, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface UnifiedFeatureGateProps {
  featureId: string;
  children: ReactNode;
  fallback?: ReactNode;
  showUpgradeCTA?: boolean;
  checkQuota?: boolean;
  currentUsage?: number;
}

export function UnifiedFeatureGate({
  featureId,
  children,
  fallback,
  showUpgradeCTA = true,
  checkQuota: shouldCheckQuota = false,
  currentUsage = 0,
}: UnifiedFeatureGateProps) {
  const { profile } = useAuth();
  const { data: tenantPlan } = useTenantPlan();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [denialReason, setDenialReason] = useState<{
    type: "not_in_plan" | "role_denied" | "quota_exceeded";
    message: string;
  } | null>(null);

  useEffect(() => {
    async function checkAccess() {
      setIsLoading(true);

      try {
        // Get feature definition
        const feature = getFeature(featureId);
        if (!feature) {
          console.error(`Feature not found: ${featureId}`);
          setHasAccess(false);
          setDenialReason({
            type: "not_in_plan",
            message: "Feature not found in registry",
          });
          setIsLoading(false);
          return;
        }

        // Check role access - get from user_roles table
        if (!profile?.id) {
          setHasAccess(false);
          setDenialReason({
            type: "role_denied",
            message: "User not authenticated",
          });
          setIsLoading(false);
          return;
        }

        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", profile.id);

        const userRole = roles?.[0]?.role as AppRole | undefined;
        if (!userRole || !isFeatureAllowedForRole(featureId, userRole)) {
          setHasAccess(false);
          setDenialReason({
            type: "role_denied",
            message: `Your role (${userRole || "unknown"}) does not have access to this feature.`,
          });
          setIsLoading(false);
          return;
        }

        // Get tenant's plan from database
        const planTier = tenantPlan?.plan_tier as PlanCode | undefined;
        if (!planTier) {
          // Default to free plan if no plan found
          setHasAccess(false);
          setDenialReason({
            type: "not_in_plan",
            message: "No active plan found. Please contact your administrator.",
          });
          setIsLoading(false);
          return;
        }
        const tenantPlanCode: PlanCode = planTier;

        // Check plan access
        if (!isPlanFeatureIncluded(tenantPlanCode, featureId)) {
          setHasAccess(false);
          setDenialReason({
            type: "not_in_plan",
            message: `This feature (${feature.label}) is not included in your current plan.`,
          });
          setIsLoading(false);
          return;
        }

        // Check quota if requested
        if (shouldCheckQuota && profile?.tenant_id) {
          const quotaResult = await checkQuota(
            profile.tenant_id,
          featureId,
          tenantPlanCode,
          currentUsage
          );

          if (!quotaResult.allowed) {
            setHasAccess(false);
            setDenialReason({
              type: "quota_exceeded",
              message: quotaResult.reason || "Usage limit exceeded",
            });
            setIsLoading(false);
            return;
          }
        }

        // All checks passed
        setHasAccess(true);
        setDenialReason(null);
      } catch (error) {
        console.error("Error checking feature access:", error);
        setHasAccess(false);
        setDenialReason({
          type: "not_in_plan",
          message: "Error checking access",
        });
      } finally {
        setIsLoading(false);
      }
    }

    if (profile) {
      checkAccess();
    } else {
      setIsLoading(false);
      setHasAccess(false);
    }
  }, [featureId, profile, tenantPlan, shouldCheckQuota, currentUsage]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }

  // Has access - render children
  if (hasAccess) {
    return <>{children}</>;
  }

  // No access - show fallback
  if (fallback) {
    return <>{fallback}</>;
  }

  // No access - show upgrade CTA
  if (showUpgradeCTA && denialReason) {
    const feature = getFeature(featureId);

    return (
      <Alert>
        {denialReason.type === "not_in_plan" ? (
          <TrendingUp className="h-4 w-4" />
        ) : (
          <Lock className="h-4 w-4" />
        )}
        <AlertTitle>
          {denialReason.type === "not_in_plan"
            ? "Upgrade Required"
            : denialReason.type === "quota_exceeded"
            ? "Usage Limit Reached"
            : "Access Restricted"}
        </AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{denialReason.message}</p>
          {feature && (
            <p className="text-sm text-muted-foreground">
              <strong>{feature.label}</strong>: {feature.description}
            </p>
          )}
          {denialReason.type === "not_in_plan" && (
            <Button
              onClick={() => navigate("/settings/subscription")}
              variant="outline"
              size="sm"
            >
              <TrendingUp className="mr-2 h-4 w-4" />
              View Plans
            </Button>
          )}
          {denialReason.type === "role_denied" && (
            <p className="text-sm text-muted-foreground">
              Contact your administrator for access.
            </p>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  // No access and no CTA
  return null;
}
