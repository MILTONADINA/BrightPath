/**
 * PlanGate Component
 *
 * @deprecated This component is deprecated. Use `FeatureGate` from `@/components/ui/FeatureGate` instead.
 *
 * This component shows upgrade CTAs which violates the design principle of hiding
 * unavailable features. Migration path:
 *
 * Old:
 * <PlanGate featureKey="student_management" showUpgrade={true}>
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

import { ReactNode } from "react";
import { useFeatureAccess } from "@/hooks/usePlanGating";
import { UpgradeCTA } from "./UpgradeCTA";

interface PlanGateProps {
  featureKey: string;
  children: ReactNode;
  fallback?: ReactNode;
  showUpgrade?: boolean;
}

export function PlanGate({
  featureKey,
  children,
  fallback,
  showUpgrade = true,
}: PlanGateProps) {
  const { hasAccess } = useFeatureAccess(featureKey);

  if (!hasAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }

    if (showUpgrade) {
      return <UpgradeCTA featureKey={featureKey} />;
    }

    return null;
  }

  return <>{children}</>;
}
