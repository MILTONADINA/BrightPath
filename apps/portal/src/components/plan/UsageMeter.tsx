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
import { Box } from "@mui/material";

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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
        <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        <span>{label || "Unlimited"}</span>
      </Box>
    );
  }

  const isNearLimit = percentUsed >= 80;
  const isAtLimit = !canUse;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
        <Box component="span" sx={{ fontWeight: 500 }}>
          {label || "Usage"}: {used} / {limit}
        </Box>
        {remaining !== null && (
          <Box
            component="span"
            sx={{
              fontSize: '0.75rem',
              color: isAtLimit ? 'error.main' : isNearLimit ? '#eab308' : 'text.secondary',
            }}
          >
            {remaining} remaining
          </Box>
        )}
      </Box>
      <Progress
        value={percentUsed}
        sx={{ height: 8, bgcolor: isAtLimit ? 'error.light' : isNearLimit ? '#fef9c3' : undefined }}
      />
      {isAtLimit && showUpgrade && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, color: 'error.main', bgcolor: 'error.light' }}>
          <WarningIcon sx={{ height: 16, width: 16, flexShrink: 0 }} />
          <Box component="span" sx={{ fontSize: '0.75rem', flex: 1 }}>Limit reached</Box>
          <Button
            size="sm"
            variant="outline"
            onClick={() => { void navigate("/settings/subscription"); /* void: router navigation does not reject unhandled */ }}
            sx={{ height: 28, fontSize: '0.75rem' }}
          >
            Upgrade
          </Button>
        </Box>
      )}
    </Box>
  );
}
