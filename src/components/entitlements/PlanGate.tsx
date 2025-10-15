/**
 * PlanGate Component
 * Conditionally renders children based on feature access
 * Shows upgrade CTA if feature is not available
 */

import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { EntitlementsService } from "@/lib/entitlements/EntitlementsService";
import { UpgradeCTA } from "./UpgradeCTA";

interface PlanGateProps {
  featureKey: string;
  children: ReactNode;
  fallback?: ReactNode;
  showUpgradeCTA?: boolean;
}

export function PlanGate({
  featureKey,
  children,
  fallback,
  showUpgradeCTA = true,
}: PlanGateProps) {
  const { profile } = useAuth();
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);

  useEffect(() => {
    if (!profile?.tenant_id) {
      setHasAccess(false);
      return;
    }

    EntitlementsService.hasFeature(profile.tenant_id, featureKey).then(
      setHasAccess
    );
  }, [profile?.tenant_id, featureKey]);

  // Loading state
  if (hasAccess === null) {
    return null;
  }

  // Has access - render children
  if (hasAccess) {
    return <>{children}</>;
  }

  // No access - show fallback or upgrade CTA
  if (fallback) {
    return <>{fallback}</>;
  }

  if (showUpgradeCTA) {
    return <UpgradeCTA featureKey={featureKey} />;
  }

  return null;
}
