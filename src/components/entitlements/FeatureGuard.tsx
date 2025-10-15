/**
 * Feature Guard Component
 * Lightweight guard for hiding/showing UI elements based on features
 */

import { ReactNode } from "react";
import { useEntitlements } from "@/hooks/useEntitlements";
import { Loader2 } from "lucide-react";

interface FeatureGuardProps {
  featureKey: string;
  children: ReactNode;
  fallback?: ReactNode;
  loading?: ReactNode;
}

export function FeatureGuard({
  featureKey,
  children,
  fallback = null,
  loading = <Loader2 className="h-4 w-4 animate-spin" />,
}: FeatureGuardProps) {
  const { planInfo, isLoading } = useEntitlements();

  if (isLoading) {
    return <>{loading}</>;
  }

  if (!planInfo) {
    return <>{fallback}</>;
  }

  const hasFeature = planInfo.features[featureKey] === true;

  if (!hasFeature) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
