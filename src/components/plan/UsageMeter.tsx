/**
 * UsageMeter Component
 * Shows usage progress for limited features
 */

import { Progress } from "@/components/ui/progress";
import CheckIcon from "@mui/icons-material/Check";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useFeatureLimit } from "@/hooks/usePlanGating";

interface UsageMeterProps {
  featureKey: string;
  currentUsage: number;
  label?: string;
  showUpgrade?: boolean;
}

export function UsageMeter({
  featureKey,
  currentUsage,
  label,
  showUpgrade = true,
}: UsageMeterProps) {
  const navigate = useNavigate();
  const { canUse, limit, used, remaining, isUnlimited, percentUsed } = useFeatureLimit(
    featureKey,
    currentUsage
  );

  if (isUnlimited) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckIcon className="h-4 w-4 text-green-500" />
        <span>{label || "Unlimited"}</span>
      </div>
    );
  }

  const isNearLimit = percentUsed >= 80;
  const isAtLimit = !canUse;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">
          {label || "Usage"}: {used} / {limit}
        </span>
        {remaining !== null && (
          <span
            className={`text-xs ${
              isAtLimit
                ? "text-destructive"
                : isNearLimit
                ? "text-yellow-500"
                : "text-muted-foreground"
            }`}
          >
            {remaining} remaining
          </span>
        )}
      </div>
      <Progress
        value={percentUsed}
        className={`h-2 ${isAtLimit ? "bg-destructive/20" : isNearLimit ? "bg-yellow-500/20" : ""}`}
      />
      {isAtLimit && showUpgrade && (
        <div className="flex items-center gap-2 p-2 rounded-md bg-destructive/10 text-destructive">
          <WarningIcon className="h-4 w-4 flex-shrink-0" />
          <span className="text-xs flex-1">Limit reached</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/settings/subscription")}
            className="h-7 text-xs"
          >
            Upgrade
          </Button>
        </div>
      )}
    </div>
  );
}
