/**
 * PlanGate Component
 *
 * @deprecated This component is deprecated. Use `FeatureGate` from `@/components/ui/FeatureGate` instead.
 *
 * This component shows upgrade CTAs which violates the design principle of hiding
 * unavailable features. Migration path:
 *
 * Old:
 * <PlanGate featureKey="student_management" showUpgradeCTA={true}>
 *   <StudentList />
 * </PlanGate>
 *
 * New:
 * <FeatureGate featureKey="student_management" fallback={null}>
 *   <StudentList />
 * </FeatureGate>
 *
 * @deprecated Use FeatureGate from @/components/ui/FeatureGate instead
 */

import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { hasFeatureAccess } from "@/lib/entitlements/entitlementsService";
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

    hasFeatureAccess(profile.tenant_id, featureKey).then(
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
