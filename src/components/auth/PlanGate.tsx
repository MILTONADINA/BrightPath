import { useEntitlements } from "@/hooks/useEntitlements";
import { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PlanGateProps {
  /** The plan required to view the content. */
  plan: "free" | "pro" | "premium";
  /** The content to render if the user has the required plan. */
  children: ReactNode;
  /** An optional fallback component to render if the user does not have the plan. */
  fallback?: ReactNode;
  /** Feature name for the upgrade prompt (optional) */
  featureName?: string;
  /** Feature description for the upgrade prompt (optional) */
  featureDescription?: string;
}

const PLAN_NAMES: Record<"free" | "pro" | "premium", string> = {
  free: "Free",
  pro: "Pro",
  premium: "Enterprise",
};

/**
 * A component that conditionally renders its children based on the user's current subscription plan.
 * Shows a user-friendly upgrade prompt if the plan requirement is not met.
 */
export function PlanGate({
  plan,
  children,
  fallback,
  featureName,
  featureDescription
}: PlanGateProps) {
  const { hasPlan, subscription } = useEntitlements();
  const navigate = useNavigate();

  if (hasPlan(plan)) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  // Default upgrade prompt matching spec
  const planName = PLAN_NAMES[plan];
  const displayName = featureName || "This feature";
  const displayDescription = featureDescription || `Get access to powerful tools and capabilities for your school.`;

  return (
    <Card className="border-dashed">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-full bg-muted">
            <Lock className="h-5 w-5 text-muted-foreground" />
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
          Your current plan ({subscription?.plan_catalog?.tier_name || "Free"}) does not include this feature.
          Upgrade to unlock powerful tools for your school.
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => navigate("/settings/billing")}
            className="flex-1"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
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
