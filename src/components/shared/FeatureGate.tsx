/**
 * Feature Gate Component (V2)
 * Conditionally renders children based on entitlement access
 */

import { ReactNode, useEffect, useState } from "react";
import { useEntitlements } from "@/hooks/useEntitlements";
import { LockedFeature } from "./LockedFeature";

type FeatureGateProps = {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
  featureName?: string;
  description?: string;
  requiredPlan?: string;
  icon?: ReactNode;
};

export function FeatureGate({
  feature,
  children,
  fallback,
  featureName,
  description,
  requiredPlan,
  icon,
}: FeatureGateProps) {
  const { hasFeature, isLoading } = useEntitlements();
  const [isEnabled, setIsEnabled] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkFeature() {
      setChecking(true);
      const enabled = await hasFeature(feature);
      setIsEnabled(enabled);
      setChecking(false);
    }
    
    if (!isLoading) {
      checkFeature();
    }
  }, [feature, hasFeature, isLoading]);

  if (isLoading || checking) {
    return <div className="animate-pulse bg-muted h-32 rounded-lg" />;
  }

  if (!isEnabled) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <LockedFeature
        featureName={featureName || feature.replace(/_/g, " ")}
        description={description || `This feature requires a plan upgrade`}
        requiredPlan={requiredPlan}
        icon={icon}
      />
    );
  }

  return <>{children}</>;
}
