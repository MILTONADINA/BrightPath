import { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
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
    return <Box sx={{  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' ,  bgcolor: 'action.hover', height: '8rem', borderRadius: 2  }} />;
  }

  const { allowed, reason } = canPerformAction(parameterKey, currentUsage);
  const limit = getParameter(parameterKey);

  if (!allowed) {
    return (
      <Alert variant="destructive">
        <WarningIcon sx={{ height: '1rem', width: '1rem' }} />
        <AlertTitle>Usage Limit Reached</AlertTitle>
        <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <p>{reason}</p>
          <Typography sx={{ fontSize: '0.875rem' }}>
            Current usage: {currentUsage} / {limit}
          </Typography>
          <Button
            onClick={() => { void navigate("/settings"); /* navigate result is handled by the router */ }}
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

  // Show warning when approaching limit (80%+)
  if (limit && currentUsage / limit >= 0.8) {
    return (
      <Box sx={{ '& > * + *': { mt: 2 } }}>
        <Alert>
          <WarningIcon sx={{ height: '1rem', width: '1rem' }} />
          <AlertTitle>Approaching Limit</AlertTitle>
          <AlertDescription>
            You're using {currentUsage} of {limit} {parameterKey.replace(/_/g, ' ')}.
            Consider upgrading soon to avoid interruptions.
          </AlertDescription>
        </Alert>
        {children}
      </Box>
    );
  }

  return <>{children}</>;
}
