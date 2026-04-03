/**
 * Feature Flag Gate Component (SG-10)
 *
 * Conditionally renders children based on a feature flag from the
 * backend feature-flags system. This is distinct from the role/plan-based
 * FeatureGate in components/ui/ -- this one checks runtime feature flags only.
 *
 * @example
 * <FeatureFlagGate feature="advanced-analytics">
 *   <AdvancedAnalyticsDashboard />
 * </FeatureFlagGate>
 *
 * @example
 * <FeatureFlagGate feature="bulk-sms" fallback={<ComingSoonBanner />}>
 *   <BulkSmsPanel />
 * </FeatureFlagGate>
 */

import { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";

interface FeatureFlagGateProps {
  /** Feature flag key (kebab-case, matching backend feature_flags.key) */
  feature: string;
  /** Content to render when the feature is enabled */
  children: ReactNode;
  /** Content to render when the feature is disabled (default: null = hidden) */
  fallback?: ReactNode;
  /** Whether to show a spinner while loading (default: false = render nothing) */
  showLoading?: boolean;
}

export function FeatureFlagGate({
  feature,
  children,
  fallback = null,
  showLoading = false,
}: FeatureFlagGateProps) {
  const { data: isEnabled, isLoading } = useFeatureFlag(
    feature as Parameters<typeof useFeatureFlag>[0],
  );

  if (isLoading) {
    if (showLoading) {
      return (
        <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
          <CircularProgress size={20} />
        </Box>
      );
    }
    return null;
  }

  if (!isEnabled) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

export default FeatureFlagGate;
