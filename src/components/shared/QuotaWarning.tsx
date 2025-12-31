/**
 * Quota Warning Component
 * Displays warnings when approaching or at quota limits
 */

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import type { QuotaStatus } from "@/lib/entitlements/quotaService";

interface QuotaWarningProps {
  status: QuotaStatus;
  counterKey: string;
  actionLabel?: string;
}

export function QuotaWarning({ status, counterKey, actionLabel }: QuotaWarningProps) {
  const navigate = useNavigate();

  if (status.unlimited) {
    return null;
  }

  const percentUsed = status.percentUsed || 0;
  const isAtLimit = !status.allowed;
  const isWarning = percentUsed >= 80 && !isAtLimit;

  if (!isAtLimit && !isWarning) {
    return null;
  }

  const label = actionLabel || counterKey.replace(/_/g, ' ');

  return (
    <Alert variant={isAtLimit ? "destructive" : "default"}>
      <WarningIcon className="h-4 w-4" />
      <AlertTitle>
        {isAtLimit ? "Quota Limit Reached" : "Approaching Quota Limit"}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <p>
          {isAtLimit 
            ? `You've reached your limit for ${label}.`
            : `You're using ${percentUsed.toFixed(0)}% of your ${label} quota.`
          }
        </p>
        <div className="space-y-2">
          <Progress value={percentUsed} className="w-full" />
          <p className="text-sm">
            {status.current} / {status.limit} used
            {status.available !== undefined && ` (${status.available} remaining)`}
          </p>
        </div>
        <Button
          onClick={() => navigate("/settings/subscription")}
          variant="outline"
          size="sm"
        >
          <TrendingUpIcon className="mr-2 h-4 w-4" />
          Upgrade Plan
        </Button>
      </AlertDescription>
    </Alert>
  );
}
