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
import { Box } from "@mui/material";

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
  const _remaining = limit - currentUsage;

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
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleAction();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            handleAction();
          }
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
      <Card sx={{ border: '1px dashed', borderColor: 'divider' }}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ p: 1, borderRadius: '50%', bgcolor: 'error.light' }}>
              <WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
            </Box>
            <Box sx={{ flex: 1 }}>
              <CardTitle sx={{ fontSize: '1.125rem' }}>Limit Reached</CardTitle>
              <CardDescription>
                You've reached your {featureName} limit
              </CardDescription>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            You've reached your plan's {featureName} limit ({currentUsage}/
            {limit}
            {unit}). To add more, please upgrade to a higher plan or contact us
            for a custom quote.
          </Box>

          {resetDate && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Your quota will reset on{" "}
              {new Date(resetDate).toLocaleDateString()}. Alternatively, you can
              archive inactive items to free up slots.
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              onClick={() => {
                try {
                  void navigate("/settings/billing"); // void: router navigation does not reject unhandled
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[QuotaGate] Navigation error:", error);
                    })
                    .catch(() => {});
                }
              }}
              sx={{ flex: 1 }}
            >
              <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Upgrade Plan
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                try {
                  void navigate("/help"); // void: router navigation does not reject unhandled
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[QuotaGate] Navigation error:", error);
                    })
                    .catch(() => {});
                }
              }}
            >
              Contact Sales
            </Button>
          </Box>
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
