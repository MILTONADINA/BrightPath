import { ReactNode } from "react";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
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
  const { hasFeature, isLoading } = usePlanFeatures();

  if (isLoading) {
    return <div className="animate-pulse bg-muted h-32 rounded-lg" />;
  }

  const isEnabled = hasFeature(feature);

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
