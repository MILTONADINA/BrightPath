import { useEntitlements } from "@/hooks/useEntitlements";
import { ReactNode, Suspense } from "react";

interface FeatureGuardProps {
  /** The feature key required to render the children. */
  feature: string;
  /** The content to render if the user has access to the feature. */
  children: ReactNode;
  /** An optional fallback component to render if the user lacks the feature. */
  fallback?: ReactNode;
}

/**
 * A component that conditionally renders its children based on whether the user has access to a specific feature,
 * checking both their role-based capabilities and plan-based entitlements.
 */
export function FeatureGuard({ feature, children, fallback = null }: FeatureGuardProps) {
  const { hasFeature } = useEntitlements();
  const canAccess = hasFeature(feature);

  if (canAccess) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
