/**
 * PlanGate Component (Deprecated)
 *
 * Shows upgrade CTA automatically when feature is not available.
 *
 * @deprecated Use FeatureGate from @/components/ui/FeatureGate instead.
 * This component is kept for backwards compatibility.
 *
 * @example
 * <PlanGate featureKey="analytics_dashboard">
 *   <AnalyticsDashboard />
 * </PlanGate>
 */

import { ReactNode, useState, useEffect } from "react";
import { useCapabilities } from "@/hooks/useCapabilities";
import { UpgradeCTA } from "./UpgradeCTA";
import { Loader2 } from "lucide-react";

interface PlanGateProps {
  /** Feature key to check (checked against role capabilities + plan entitlements) */
  featureKey: string;
  /** Content to render if access granted */
  children: ReactNode;
  /** Loading state UI (default: spinner) */
  loading?: ReactNode;
}

export function PlanGate({
  featureKey,
  children,
  loading = <Loader2 className="h-4 w-4 animate-spin" />,
}: PlanGateProps) {
  const { canUseFeature } = useCapabilities();
  const [isAllowed, setIsAllowed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkAccess() {
      setChecking(true);
      try {
        const allowed = await canUseFeature(featureKey);
        setIsAllowed(allowed);
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("PlanGate check failed:", error);
        setIsAllowed(false);
      } finally {
        setChecking(false);
      }
    }

    checkAccess();
  }, [featureKey, canUseFeature]);

  if (checking) {
    return <>{loading}</>;
  }

  if (!isAllowed) {
    return <UpgradeCTA featureKey={featureKey} />;
  }

  return <>{children}</>;
}

