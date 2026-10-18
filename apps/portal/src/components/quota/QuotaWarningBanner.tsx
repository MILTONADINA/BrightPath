/**
 * Quota Warning Banner Component
 * Shows warnings when approaching or reaching plan limits
 * Matches specification: 80% warning, 95% warning, 100% hard block
 */

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import CloseIcon from "@mui/icons-material/Close";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { useQuotaWarning } from "@/hooks/useQuotaWarning";
import { Box } from "@mui/material";

interface QuotaWarningBannerProps {
  featureKey: string;
  label?: string;
  unit?: string;
  onDismiss?: () => void;
  className?: string;
  showUpgradeButton?: boolean;
}

export function QuotaWarningBanner({
  featureKey,
  label,
  unit = "",
  onDismiss,
  className,
  showUpgradeButton = true,
}: QuotaWarningBannerProps) {
  const navigate = useNavigate();
  const warningState = useQuotaWarning(featureKey, label);

  const {
    currentUsage,
    limit,
    percentUsed,
    isAtLimit,
    isAtWarning95,
    _isAtWarning80,
    shouldShowWarning,
    _warningLevel,
    remaining,
    resetDate,
    availability,
    error,
    retry,
  } = warningState;

  if (availability === "error") {
    return (
      <Alert variant="destructive" className={className}>
        <WarningIcon sx={{ height: 16, width: 16 }} />
        <AlertTitle>Quota usage unavailable</AlertTitle>
        <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <p>
            {error instanceof Error ? error.message : "We could not verify your current plan usage."}
          </p>
          <Box>
            <Button size="sm" variant="outline" onClick={() => { void retry(); }}>
              Retry quota check
            </Button>
          </Box>
        </AlertDescription>
      </Alert>
    );
  }

  if (!shouldShowWarning || !limit || percentUsed === null || currentUsage === null) {
    return null;
  }

  const displayLabel = label || featureKey.replace(/_/g, " ");

  const getMessage = () => {
    if (isAtLimit) {
      return `You've reached your plan's ${displayLabel} limit (${currentUsage}/${limit}${unit}). To continue using this feature, please upgrade your plan or contact us for a custom quote.`;
    }
    if (isAtWarning95) {
      return `You're very close to your ${displayLabel} limit (${currentUsage}/${limit}${unit}). Only ${remaining ?? 0}${unit} remaining. Consider upgrading your plan to avoid interruption.`;
    }
    return `You're using ${percentUsed.toFixed(0)}% of your ${displayLabel} quota (${currentUsage}/${limit}${unit}). Plan ahead or consider upgrading for more capacity.`;
  };

  const getTitle = () => {
    if (isAtLimit) return "Quota Limit Reached";
    if (isAtWarning95) return "Quota Almost Full";
    return "Quota Usage Warning";
  };

  const getVariant = () => {
    if (isAtLimit) return "destructive";
    if (isAtWarning95) return "default";
    return "default";
  };

  return (
    <Alert
      variant={getVariant()}
      className={className}
    >
      {onDismiss && (
        <Button
          variant="ghost"
          size="icon"
          sx={{ position: 'absolute', right: 8, top: 8, height: 24, width: 24 }}
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <CloseIcon sx={{ height: 16, width: 16 }} />
        </Button>
      )}
      <WarningIcon sx={{ height: 16, width: 16 }} />
      <AlertTitle>{getTitle()}</AlertTitle>
      <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <p>{getMessage()}</p>

        {/* Progress bar */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Usage</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {currentUsage} / {limit}{unit} ({percentUsed.toFixed(0)}%)
            </Box>
          </Box>
          <Progress
            value={Math.min(100, percentUsed)}
          />
        </Box>

        {/* Reset date info */}
        {resetDate && !isAtLimit && (
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Your quota resets on {new Date(resetDate).toLocaleDateString()}
          </Box>
        )}

        {/* Actions */}
        {showUpgradeButton && (
          <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
            <Button
              size="sm"
              onClick={() => { void navigate("/settings/subscription"); /* void: router navigation does not reject unhandled */ }}
              variant={isAtLimit ? "default" : "outline"}
            >
              <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
              {isAtLimit ? "Upgrade Now" : "Upgrade Plan"}
            </Button>
            {!isAtLimit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { void navigate("/help"); /* void: router navigation does not reject unhandled */ }}
              >
                Contact Sales
              </Button>
            )}
          </Box>
        )}
      </AlertDescription>
    </Alert>
  );
}
