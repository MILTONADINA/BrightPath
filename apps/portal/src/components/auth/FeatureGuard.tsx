import { useEntitlements } from "@/hooks/useEntitlements";
import CircularProgress from "@mui/material/CircularProgress";
import { ReactNode, useEffect, useState } from "react";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

interface FeatureGuardProps {
  /** The feature key required to render the children. */
  feature: string;
  /** The content to render if the user has access to the feature. */
  children: ReactNode;
  /** An optional fallback component to render if the user lacks the feature. */
  fallback?: ReactNode;
  /** Feature name for the upgrade prompt (optional, will be fetched if not provided) */
  featureName?: string;
  /** Feature description for the upgrade prompt (optional) */
  featureDescription?: string;
}

/**
 * A component that conditionally renders its children based on whether the user has access to a specific feature,
 * checking both their role-based capabilities and plan-based entitlements.
 * Shows a user-friendly upgrade prompt if the feature is not available.
 */
export function FeatureGuard({
  feature,
  children,
  fallback,
}: FeatureGuardProps) {
  const entitlementState = useEntitlements();
  const { hasFeature } = entitlementState;

  const [canAccess, setCanAccess] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [accessError, setAccessError] = useState<unknown>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkAccess() {
      setIsLoading(true);
      setAccessError(null);
      try {
        const access = await hasFeature(feature);
        if (isMounted) {
          setCanAccess(access);
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error checking feature access:", error);
        if (isMounted) {
          setCanAccess(false);
          setAccessError(error);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void checkAccess(); // void: checkAccess catches and logs its own errors

    return () => {
      isMounted = false;
    };
  }, [feature, hasFeature]);

  if (entitlementState.isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
        <CircularProgress size={24} sx={{ color: 'text.secondary' }} />
      </Box>
    );
  }

  const unavailableError = entitlementState.error || accessError;
  if (unavailableError || entitlementState.isKnown === false) {
    return (
      <ErrorState
        error={unavailableError ?? new Error('Entitlement state is not available')}
        title="Feature access unavailable"
        message="BrightPath could not verify this tenant's feature entitlement."
        retry={() => void entitlementState.refetch()}
      />
    );
  }

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
        <CircularProgress size={24} sx={{ color: 'text.secondary' }} />
      </Box>
    );
  }

  if (canAccess) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  // Default behavior: Hide feature (don't show "Access Denied" message)
  // This matches specification: "UI should not render unavailable features"
  return null;
}
