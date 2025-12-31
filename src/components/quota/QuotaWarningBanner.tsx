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
import { cn } from "@/lib/utils";
import { useQuotaWarning } from "@/hooks/useQuotaWarning";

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
    isAtWarning80,
    shouldShowWarning,
    warningLevel,
    remaining,
    resetDate,
  } = warningState;

  if (!shouldShowWarning || !limit) {
    return null;
  }

  const displayLabel = label || featureKey.replace(/_/g, " ");

  const getMessage = () => {
    if (isAtLimit) {
      return `You've reached your plan's ${displayLabel} limit (${currentUsage}/${limit}${unit}). To continue using this feature, please upgrade your plan or contact us for a custom quote.`;
    }
    if (isAtWarning95) {
      return `You're very close to your ${displayLabel} limit (${currentUsage}/${limit}${unit}). Only ${remaining}${unit} remaining. Consider upgrading your plan to avoid interruption.`;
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
      className={cn(
        "relative",
        isAtLimit && "border-destructive",
        isAtWarning95 && "border-yellow-500",
        isAtWarning80 && "border-blue-500",
        className
      )}
    >
      {onDismiss && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-2 h-6 w-6"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <CloseIcon className="h-4 w-4" />
        </Button>
      )}
      <WarningIcon className="h-4 w-4" />
      <AlertTitle>{getTitle()}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{getMessage()}</p>

        {/* Progress bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Usage</span>
            <span className="font-medium">
              {currentUsage} / {limit}{unit} ({percentUsed.toFixed(0)}%)
            </span>
          </div>
          <Progress
            value={Math.min(100, percentUsed)}
            className={cn(
              "h-2",
              isAtLimit && "[&>div]:bg-destructive",
              isAtWarning95 && "[&>div]:bg-yellow-500",
              isAtWarning80 && "[&>div]:bg-blue-500"
            )}
          />
        </div>

        {/* Reset date info */}
        {resetDate && !isAtLimit && (
          <p className="text-xs text-muted-foreground">
            Your quota resets on {new Date(resetDate).toLocaleDateString()}
          </p>
        )}

        {/* Actions */}
        {showUpgradeButton && (
          <div className="flex gap-2 pt-2">
            <Button
              size="sm"
              onClick={() => navigate("/settings/subscription")}
              variant={isAtLimit ? "default" : "outline"}
              className={cn(
                isAtLimit && "bg-destructive hover:bg-destructive/90",
                isAtWarning95 && "border-yellow-500 text-yellow-700 hover:bg-yellow-50"
              )}
            >
              <TrendingUpIcon className="h-4 w-4 mr-2" />
              {isAtLimit ? "Upgrade Now" : "Upgrade Plan"}
            </Button>
            {!isAtLimit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => navigate("/support")}
              >
                Contact Sales
              </Button>
            )}
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}

