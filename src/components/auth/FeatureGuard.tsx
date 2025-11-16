import { useEntitlements } from "@/hooks/useEntitlements";
import { ReactNode, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, TrendingUp, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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
  featureName,
  featureDescription
}: FeatureGuardProps) {
  const { hasFeature, subscription } = useEntitlements();
  const navigate = useNavigate();
  const [canAccess, setCanAccess] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fetch feature definition to get plan requirement
  const { data: featureDef } = useQuery({
    queryKey: ["feature-flag", feature],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("name, tier_required, description")
        .eq("name", feature)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!feature,
  });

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
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error checking feature access:", error);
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
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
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
