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
import { getPlan, type PlanCode } from "@/lib/features/planMatrix";
import { Box } from "@mui/material";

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
    const plans: PlanCode[] = ["standalone-free", "standalone-basic", "standalone-pro", "standalone-enterprise"];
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: '1px dashed', borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
        <LockIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        <Box sx={{ flex: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{featureInfo.name}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Requires {featureInfo.plan} plan</Box>
        </Box>
        <Button size="sm" onClick={() => { void navigate("/settings/subscription"); /* void: router navigation does not reject unhandled */ }}>
          Upgrade
        </Button>
      </Box>
    );
  }

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ p: 1.5, borderRadius: '50%', bgcolor: 'primary.light', opacity: 0.9 }}>
            <LockIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          </Box>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {featureInfo.name}
              <AutoAwesomeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            </CardTitle>
            <CardDescription>Available on {featureInfo.plan} plan and higher</CardDescription>
          </div>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{featureInfo.description}</Box>
        <Button onClick={() => { void navigate("/settings/subscription"); /* void: router navigation does not reject unhandled */ }} sx={{ width: '100%' }}>
          <AutoAwesomeIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Upgrade Now
        </Button>
      </CardContent>
    </Card>
  );
}
