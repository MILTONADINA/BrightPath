import { useEntitlements } from "@/hooks/useEntitlements";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useFeatureAccess } from "@/hooks/usePlanGating";
import { getFeature } from "@/lib/features/featureRegistry";
import { ReactNode, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface PlanGateProps {
  /** The feature key required to view the content (preferred). */
  featureKey?: string;
  /** The plan required to view the content (legacy, use featureKey instead). */
  plan?: "free" | "pro" | "premium";
  /** The content to render if the user has the required feature/plan. */
  children: ReactNode;
  /** An optional fallback component to render if the user does not have access. */
  fallback?: ReactNode;
  /** Feature name for the upgrade prompt (optional, auto-detected from featureKey if not provided) */
  featureName?: string;
  /** Feature description for the upgrade prompt (optional, auto-detected from featureKey if not provided) */
  featureDescription?: string;
}

const PLAN_NAMES: Record<"free" | "pro" | "premium", string> = {
  free: "Free",
  pro: "Pro",
  premium: "Enterprise",
};

/**
 * A component that conditionally renders its children based on feature access or plan.
 * Shows a user-friendly upgrade prompt if access is not available.
 * Prefer using featureKey over plan for more granular control.
 */
export function PlanGate({
  featureKey,
  plan,
  children,
  fallback,
  featureName,
  featureDescription
}: PlanGateProps) {
  const { hasPlan, planCatalog } = useEntitlements();
  // Always call hook - pass empty string if featureKey is not provided (hook should handle this safely)
  const { hasAccess: hasFeatureAccess } = useFeatureAccess(featureKey || "");
  const navigate = useNavigate();

  // Get feature metadata if featureKey is provided
  const feature = useMemo(() => {
    if (featureKey) {
      return getFeature(featureKey);
    }
    return null;
  }, [featureKey]);

  // Check access: feature-based (preferred) or plan-based (legacy)
  const hasAccess = featureKey
    ? hasFeatureAccess
    : plan
      ? hasPlan(plan)
      : true; // If neither provided, allow access (backward compatibility)

  if (hasAccess) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  // Determine display name and description
  const displayName = featureName || feature?.label || "This feature";
  const displayDescription = featureDescription || feature?.description || `Get access to powerful tools and capabilities for your school.`;

  // Determine required plan name
  let planName = "a higher tier";
  if (plan) {
    planName = PLAN_NAMES[plan];
  } else if (feature) {
    // Try to determine plan from feature registry or plan matrix
    // For now, use a generic message
    planName = "a higher tier";
  }

  return (
    <Card className="border-dashed">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-full bg-muted">
            <LockIcon className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-lg">{displayName}</CardTitle>
            <CardDescription>
              Available on {planName} plan and higher
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {displayDescription}
        </p>
        <p className="text-sm text-muted-foreground">
          Your current plan ({planCatalog?.tier_name || "Free"}) does not include this feature.
          Upgrade to unlock powerful tools for your school.
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => navigate("/settings/billing")}
            className="flex-1"
          >
            <TrendingUpIcon className="h-4 w-4 mr-2" />
            Request Upgrade
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/settings")}
          >
            Contact Sales
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
