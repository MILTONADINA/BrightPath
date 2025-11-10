/**
 * FeatureGuard Component (Deprecated)
 *
 * Plan-only feature check with custom fallback.
 *
 * @deprecated Use FeatureGate from @/components/ui/FeatureGate instead.
 * This component is kept for backwards compatibility.
 *
 * @example
 * <FeatureGuard
 *   featureKey="whatsapp_messaging"
 *   fallback={<div>WhatsApp messaging not available</div>}
 * >
 *   <WhatsAppButton />
 * </FeatureGuard>
 */

import { ReactNode, useState, useEffect } from "react";
import { useCapabilities } from "@/hooks/useCapabilities";
import { Loader2 } from "lucide-react";

interface FeatureGuardProps {
  /** Feature key to check (checked against role capabilities + plan entitlements) */
  featureKey: string;
  /** Content to render if access granted */
  children: ReactNode;
  /** Content to render if access denied (default: null = hide element) */
  fallback?: ReactNode;
  /** Loading state UI (default: spinner) */
  loading?: ReactNode;
}

export function FeatureGuard({
  featureKey,
  children,
  fallback = null,
  loading = <Loader2 className="h-4 w-4 animate-spin" />,
}: FeatureGuardProps) {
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
        prodConsole.error("FeatureGuard check failed:", error);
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
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

