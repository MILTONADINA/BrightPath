/**
 * UpgradeCTA Component
 * Shows upgrade prompts when feature is not available
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import LockIcon from "@mui/icons-material/Lock";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { getFeature } from "@/lib/features/featureRegistry";
import { getPlan } from "@/lib/features/planMatrix";

interface UpgradeCTAProps {
  featureKey: string;
  compact?: boolean;
}

export function UpgradeCTA({ featureKey, compact = false }: UpgradeCTAProps) {
  const navigate = useNavigate();

  // Get feature from registry
  const feature = getFeature(featureKey);

  // Try to determine required plan from plan matrix
  let requiredPlan = "a higher tier";
  try {
    // Check which plans include this feature
    const plans = ["standalone-free", "standalone-basic", "standalone-pro", "standalone-enterprise"];
    for (const planCode of plans) {
      const plan = getPlan(planCode);
      if (plan?.features.includes(featureKey)) {
        requiredPlan = plan.name;
        break;
      }
    }
  } catch {
    // If plan lookup fails, use generic message
  }

  const featureInfo = feature ? {
    name: feature.label,
    description: feature.description,
    plan: requiredPlan,
  } : {
    name: "Premium Feature",
    description: "Upgrade your plan to access this feature",
    plan: "Higher tier",
  };

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 border border-dashed rounded-lg bg-muted/50">
        <LockIcon className="h-5 w-5 text-muted-foreground" />
        <div className="flex-1">
          <p className="text-sm font-medium">{featureInfo.name}</p>
          <p className="text-xs text-muted-foreground">Requires {featureInfo.plan} plan</p>
        </div>
        <Button size="sm" onClick={() => navigate("/settings/subscription")}>
          Upgrade
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-full bg-primary/10">
            <LockIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <CardTitle className="flex items-center gap-2">
              {featureInfo.name}
              <AutoAwesomeIcon className="h-4 w-4 text-primary" />
            </CardTitle>
            <CardDescription>Available on {featureInfo.plan} plan and higher</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{featureInfo.description}</p>
        <Button onClick={() => navigate("/settings/subscription")} className="w-full">
          <AutoAwesomeIcon className="mr-2 h-4 w-4" />
          Upgrade Now
        </Button>
      </CardContent>
    </Card>
  );
}
