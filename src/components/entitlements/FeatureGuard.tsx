/**
 * Feature Guard Component
 * Lightweight guard for hiding/showing UI elements based on features
 */

import { ReactNode, useState, useEffect } from "react";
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
  const { hasFeature, isLoading } = useEntitlements();
  const [isEnabled, setIsEnabled] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkFeature() {
      setChecking(true);
      const enabled = await hasFeature(featureKey);
      setIsEnabled(enabled);
      setChecking(false);
    }
    
    if (!isLoading) {
      checkFeature();
    }
  }, [featureKey, hasFeature, isLoading]);

  if (isLoading || checking) {
    return <>{loading}</>;
  }

  if (!isEnabled) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
