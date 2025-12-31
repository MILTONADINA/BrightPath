/**
 * Quota Gate Component
 * Blocks actions when quota is exceeded, shows upgrade prompt
 * Matches specification: Hard block at 100%, clear messaging
 */

import { useState, ReactNode } from "react";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { QuotaBlockDialog } from "./QuotaBlockDialog";

interface QuotaGateProps {
  currentUsage: number;
  limit: number;
  featureName: string;
  unit?: string;
  resetDate?: string;
  children: ReactNode;
  fallback?: ReactNode;
  alternativeAction?: {
    label: string;
    action: () => void;
    icon?: React.ReactNode;
  };
  showDialog?: boolean;
  onActionAttempt?: () => void;
}

export function QuotaGate({
  currentUsage,
  limit,
  featureName,
  unit = "",
  resetDate,
  children,
  fallback,
  alternativeAction,
  showDialog = false,
  onActionAttempt,
}: QuotaGateProps) {
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const isAtLimit = currentUsage >= limit;
  const remaining = limit - currentUsage;

  const handleAction = () => {
    if (isAtLimit) {
      if (showDialog) {
        setDialogOpen(true);
      }
      if (onActionAttempt) {
        onActionAttempt();
      }
    }
  };

  // Wrap children to intercept actions when at limit
  const wrappedChildren =
    isAtLimit && showDialog ? (
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleAction();
        }}
      >
        {children}
      </div>
    ) : (
      children
    );

  if (!isAtLimit) {
    return <>{wrappedChildren}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <>
      <Card className="border-dashed">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-destructive/10">
              <WarningIcon className="h-5 w-5 text-destructive" />
            </div>
            <div className="flex-1">
              <CardTitle className="text-lg">Limit Reached</CardTitle>
              <CardDescription>
                You've reached your {featureName} limit
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            You've reached your plan's {featureName} limit ({currentUsage}/
            {limit}
            {unit}). To add more, please upgrade to a higher plan or contact us
            for a custom quote.
          </p>

          {resetDate && (
            <p className="text-sm text-muted-foreground">
              Your quota will reset on{" "}
              {new Date(resetDate).toLocaleDateString()}. Alternatively, you can
              archive inactive items to free up slots.
            </p>
          )}

          <div className="flex gap-2">
            <Button
              onClick={() => {
                try {
                  navigate("/settings/billing");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[QuotaGate] Navigation error:", error);
                    })
                    .catch(() =>
                      console.error(
                        "[QuotaGate] Logger import failed, error:",
                        error
                      )
                    );
                }
              }}
              className="flex-1"
            >
              <TrendingUpIcon className="h-4 w-4 mr-2" />
              Upgrade Plan
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                try {
                  navigate("/support");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[QuotaGate] Navigation error:", error);
                    })
                    .catch(() =>
                      console.error(
                        "[QuotaGate] Logger import failed, error:",
                        error
                      )
                    );
                }
              }}
            >
              Contact Sales
            </Button>
          </div>
        </CardContent>
      </Card>

      {showDialog && (
        <QuotaBlockDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          featureName={featureName}
          currentUsage={currentUsage}
          limit={limit}
          unit={unit}
          resetDate={resetDate}
          alternativeAction={alternativeAction}
        />
      )}
    </>
  );
}
