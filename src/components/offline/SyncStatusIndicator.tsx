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
          className="relative"
          disabled={isSyncing}
        >
          {isOnline ? (
            <WifiIcon className="h-4 w-4 mr-2" />
          ) : (
            <WifiOffIcon className="h-4 w-4 mr-2" />
          )}
          {isSyncing ? (
            <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <span>{totalPending}</span>
          )}
          {totalPending > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
            >
              {totalPending}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isOnline ? (
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              ) : (
                <ErrorIcon className="h-4 w-4 text-yellow-500" />
              )}
              <span className="font-semibold">
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>
            {isSyncing && (
              <Badge variant="secondary" className="gap-1">
                <CircularProgress className="h-3 w-3 animate-spin" />
                Syncing...
              </Badge>
            )}
          </div>

          {isSyncing && syncProgress.total > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Syncing operations</span>
                <span>
                  {syncProgress.current} / {syncProgress.total}
                </span>
              </div>
              <Progress
                value={(syncProgress.current / syncProgress.total) * 100}
              />
            </div>
          )}

          <Separator />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Pending</span>
              <Badge variant="outline">{pendingCount}</Badge>
            </div>
            {failedCount > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-destructive">Failed</span>
                <Badge variant="destructive">{failedCount}</Badge>
              </div>
            )}
            {conflictedCount > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-yellow-600">Conflicts</span>
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                  {conflictedCount}
                </Badge>
              </div>
            )}
          </div>

          <Separator />

          <div className="flex gap-2">
            {isOnline && totalPending > 0 && !isSyncing && (
              <Button
                size="sm"
                onClick={syncQueue}
                className="flex-1"
              >
                <RefreshIcon className="h-4 w-4 mr-2" />
                Sync Now
              </Button>
            )}
            {failedCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={retryFailed}
                className="flex-1"
              >
                Retry Failed
              </Button>
            )}
            {totalPending > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={clearQueue}
                className="text-destructive hover:text-destructive"
              >
                <CloseIcon className="h-4 w-4" />
              </Button>
            )}
          </div>

          {!isOnline && (
            <div className="text-xs text-muted-foreground bg-yellow-50 p-2 rounded">
              Changes will sync automatically when you're back online.
            </div>
          )}
        </div>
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
      className="gap-1"
    >
      {isSyncing ? (
        <CircularProgress className="h-3 w-3 animate-spin" />
      ) : isOnline ? (
        <WifiIcon className="h-3 w-3" />
      ) : (
        <WifiOffIcon className="h-3 w-3" />
      )}
      {pendingCount > 0 && <span>{pendingCount}</span>}
    </Badge>
  );
}

