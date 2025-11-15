import { useEntitlements } from "@/hooks/useEntitlements";
import { ReactNode, useEffect, useState } from "react";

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
  const [canAccess, setCanAccess] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function checkAccess() {
      setIsLoading(true);
      try {
        const access = await hasFeature(feature);
        if (isMounted) {
          setCanAccess(access);
        }
      } catch (error) {
        console.error("Error checking feature access:", error);
        if (isMounted) {
          setCanAccess(false);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    checkAccess();

    return () => {
      isMounted = false;
    };
  }, [feature, hasFeature]);

  if (isLoading) {
    return null; // Or a loading spinner if preferred
  }

  if (canAccess) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
