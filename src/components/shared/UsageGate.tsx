import { ReactNode } from "react";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

type UsageGateProps = {
  parameterKey: string;
  currentUsage: number;
  children: ReactNode;
};

export function UsageGate({
  parameterKey,
  currentUsage,
  children,
}: UsageGateProps) {
  const { canPerformAction, isLoading, getParameter } = usePlanFeatures();
  const navigate = useNavigate();

  if (isLoading) {
    return <div className="animate-pulse bg-muted h-32 rounded-lg" />;
  }

  const { allowed, reason } = canPerformAction(parameterKey, currentUsage);
  const limit = getParameter(parameterKey);

  if (!allowed) {
    return (
      <Alert variant="destructive">
        <WarningIcon className="h-4 w-4" />
        <AlertTitle>Usage Limit Reached</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{reason}</p>
          <p className="text-sm">
            Current usage: {currentUsage} / {limit}
          </p>
          <Button
            onClick={() => navigate("/settings")}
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

  // Show warning when approaching limit (80%+)
  if (limit && currentUsage / limit >= 0.8) {
    return (
      <div className="space-y-4">
        <Alert>
          <WarningIcon className="h-4 w-4" />
          <AlertTitle>Approaching Limit</AlertTitle>
          <AlertDescription>
            You're using {currentUsage} of {limit} {parameterKey.replace(/_/g, ' ')}. 
            Consider upgrading soon to avoid interruptions.
          </AlertDescription>
        </Alert>
        {children}
      </div>
    );
  }

  return <>{children}</>;
}
