/**
 * Feature Gate Component (V2)
 * Combines role-based and plan-based access control
 * Works with useCapabilities hook
 */

import { ReactNode, useState, useEffect } from "react";
import { useCapabilities } from "@/hooks/useCapabilities";
import { Loader2 } from "lucide-react";

interface FeatureGateProps {
  featureKey?: string;
  action?: string;
  children: ReactNode;
  fallback?: ReactNode;
  loading?: ReactNode;
}

export function FeatureGate({
  featureKey,
  action,
  children,
  fallback = null,
  loading = <Loader2 className="h-4 w-4 animate-spin" />,
}: FeatureGateProps) {
  const { canUseFeature, canPerformAction } = useCapabilities();
  const [isAllowed, setIsAllowed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkAccess() {
      setChecking(true);
      
      try {
        if (featureKey) {
          const allowed = await canUseFeature(featureKey);
          setIsAllowed(allowed);
        } else if (action) {
          const allowed = canPerformAction(action);
          setIsAllowed(allowed);
        } else {
          setIsAllowed(true);
        }
      } catch (error) {
        console.error("Feature gate check failed:", error);
        setIsAllowed(false);
      } finally {
        setChecking(false);
      }
    }
    
    checkAccess();
  }, [featureKey, action, canUseFeature, canPerformAction]);

  if (checking) {
    return <>{loading}</>;
  }

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
