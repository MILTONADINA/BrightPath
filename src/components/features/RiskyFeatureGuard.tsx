/**
 * Risky Feature Guard Component
 *
 * Combines platform-level feature flags with tenant-level entitlements
 * for safe rollout of risky features.
 *
 * @example
 * // Basic usage
 * <RiskyFeatureGuard flagKey="payments_webhooks" featureKey="advanced_payments">
 *   <PaymentWebhooksUI />
 * </RiskyFeatureGuard>
 *
 * @example
 * // With custom fallback
 * <RiskyFeatureGuard
 *   flagKey="analytics_kpis"
 *   featureKey="advanced_analytics"
 *   fallback={<Alert>Feature coming soon</Alert>}
 * >
 *   <AdvancedAnalytics />
 * </RiskyFeatureGuard>
 */

import { ReactNode } from "react";
import { useFeatureFlag } from "@/lib/featureFlags";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { Loader2 } from "lucide-react";

interface RiskyFeatureGuardProps {
  /** Platform-level feature flag key */
  flagKey:
    | "per_schema_isolation"
    | "entitlements_v1"
    | "otp_signup"
    | "platform_console"
    | "networks_flow"
    | "payments_skeleton"
    | "consents_enforcement"
    | "payments_webhooks"
    | "offline_packs"
    | "analytics_kpis"
    | "multilingual_packs";
  /** Tenant-level feature key (checked via entitlements) */
  featureKey: string;
  /** Content to render if both checks pass */
  children: ReactNode;
  /** Content to render if checks fail (default: null = hide) */
  fallback?: ReactNode;
  /** Loading state UI (default: spinner) */
  loading?: ReactNode;
}

export function RiskyFeatureGuard({
  flagKey,
  featureKey,
  children,
  fallback = null,
  loading = <Loader2 className="h-4 w-4 animate-spin" />,
}: RiskyFeatureGuardProps) {
  // Check platform-level feature flag
  const { data: isFlagEnabled, isLoading: isFlagLoading } = useFeatureFlag(flagKey);

  // Show loading while checking flag
  if (isFlagLoading) {
    return <>{loading}</>;
  }

  // If flag is disabled, hide feature (fail closed)
  if (!isFlagEnabled) {
    return <>{fallback}</>;
  }

  // Flag is enabled, now check entitlements (role + plan)
  return (
    <FeatureGate featureKey={featureKey} fallback={fallback} loading={loading}>
      {children}
    </FeatureGate>
  );
}

