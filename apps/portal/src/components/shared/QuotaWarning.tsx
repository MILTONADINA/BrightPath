/**
 * Quota Warning Component
 * Displays warnings when approaching or at quota limits
 */

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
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
      <WarningIcon sx={{ height: '1rem', width: '1rem' }} />
      <AlertTitle>
        {isAtLimit ? "Quota Limit Reached" : "Approaching Quota Limit"}
      </AlertTitle>
      <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <p>
          {isAtLimit
            ? `You've reached your limit for ${label}.`
            : `You're using ${percentUsed.toFixed(0)}% of your ${label} quota.`
          }
        </p>
        <Box sx={{ '& > * + *': { mt: 1 } }}>
          <Progress value={percentUsed} sx={{ width: '100%' }} />
          <Typography sx={{ fontSize: '0.875rem' }}>
            {status.current} / {status.limit} used
            {status.available !== undefined && ` (${status.available} remaining)`}
          </Typography>
        </Box>
        <Button
          onClick={() => { void navigate("/settings/subscription"); /* navigate result is handled by the router */ }}
          variant="outline"
          size="sm"
        >
          <TrendingUpIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
          Upgrade Plan
        </Button>
      </AlertDescription>
    </Alert>
  );
}
