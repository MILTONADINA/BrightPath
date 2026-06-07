/**
 * Sync Status Indicator Component
 * Displays offline queue status and sync progress
 */

import { useOfflineSync } from "@/hooks/useOfflineSync";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Box } from "@mui/material";

export function SyncStatusIndicator() {
  const {
    isOnline,
    pendingCount,
    failedCount,
    conflictedCount,
    isSyncing,
    syncProgress,
    syncQueue,
    retryFailed,
    clearQueue,
  } = useOfflineSync();

  const totalPending = pendingCount + failedCount + conflictedCount;

  if (totalPending === 0 && isOnline) {
    return null; // Don't show indicator when everything is synced and online
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          sx={{ position: 'relative' }}
          disabled={isSyncing}
        >
          {isOnline ? (
            <WifiIcon sx={{ height: 16, width: 16, mr: 1 }} />
          ) : (
            <WifiOffIcon sx={{ height: 16, width: 16, mr: 1 }} />
          )}
          {isSyncing ? (
            <CircularProgress sx={{ height: 16, width: 16, mr: 1, animation: 'spin 1s linear infinite' }} />
          ) : (
            <span>{totalPending}</span>
          )}
          {totalPending > 0 && (
            <Badge
              variant="destructive"
              sx={{ position: 'absolute', top: -8, right: -8, height: 20, width: 20, borderRadius: '50%', p: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem' }}
            >
              {totalPending}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent sx={{ width: 320 }} align="end">
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {isOnline ? (
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              ) : (
                <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              )}
              <Box component="span" sx={{ fontWeight: 600 }}>
                {isOnline ? "Online" : "Offline"}
              </Box>
            </Box>
            {isSyncing && (
              <Badge variant="secondary" sx={{ gap: 0.5 }}>
                <CircularProgress sx={{ height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
                Syncing...
              </Badge>
            )}
          </Box>

          {isSyncing && syncProgress.total > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Syncing operations</span>
                <span>
                  {syncProgress.current} / {syncProgress.total}
                </span>
              </Box>
              <Progress
                value={(syncProgress.current / syncProgress.total) * 100}
              />
            </Box>
          )}

          <Separator />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Pending</span>
              <Badge variant="outline">{pendingCount}</Badge>
            </Box>
            {failedCount > 0 && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ color: 'error.main' }}>Failed</Box>
                <Badge variant="destructive">{failedCount}</Badge>
              </Box>
            )}
            {conflictedCount > 0 && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ color: 'warning.main' }}>Conflicts</Box>
                <Badge variant="outline" sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>
                  {conflictedCount}
                </Badge>
              </Box>
            )}
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', gap: 1 }}>
            {isOnline && totalPending > 0 && !isSyncing && (
              <Button
                size="sm"
                onClick={syncQueue}
                sx={{ flex: 1 }}
              >
                <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Sync Now
              </Button>
            )}
            {failedCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={retryFailed}
                sx={{ flex: 1 }}
              >
                Retry Failed
              </Button>
            )}
            {totalPending > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={clearQueue}
                sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                aria-label="Clear queue"
              >
                <CloseIcon sx={{ height: 16, width: 16 }} />
              </Button>
            )}
          </Box>

          {!isOnline && (
            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', bgcolor: 'warning.light', p: 1, borderRadius: 1 }}>
              Changes will sync automatically when you're back online.
            </Box>
          )}
        </Box>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Compact sync status badge for use in headers/navbars
 */
export function SyncStatusBadge() {
  const { isOnline, pendingCount, isSyncing } = useOfflineSync();

  if (pendingCount === 0 && isOnline) return null;

  return (
    <Badge
      variant={isOnline ? "secondary" : "destructive"}
      sx={{ gap: 0.5 }}
    >
      {isSyncing ? (
        <CircularProgress sx={{ height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
      ) : isOnline ? (
        <WifiIcon sx={{ height: 12, width: 12 }} />
      ) : (
        <WifiOffIcon sx={{ height: 12, width: 12 }} />
      )}
      {pendingCount > 0 && <span>{pendingCount}</span>}
    </Badge>
  );
}

