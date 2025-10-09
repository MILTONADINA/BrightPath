/**
 * PlanGate Component
 * Conditionally renders content based on feature access
 */

import { ReactNode } from "react";
import { useFeatureAccess } from "@/hooks/usePlanGating";
import { UpgradeCTA } from "./UpgradeCTA";

interface PlanGateProps {
  featureKey: string;
  children: ReactNode;
  fallback?: ReactNode;
  showUpgrade?: boolean;
}

export function PlanGate({
  featureKey,
  children,
  fallback,
  showUpgrade = true,
}: PlanGateProps) {
  const { hasAccess } = useFeatureAccess(featureKey);

  if (!hasAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }

    if (showUpgrade) {
      return <UpgradeCTA featureKey={featureKey} />;
    }

    return null;
  }

  return <>{children}</>;
}
