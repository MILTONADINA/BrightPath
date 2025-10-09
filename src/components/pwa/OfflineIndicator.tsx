/**
 * Offline Indicator Component
 * Shows sync status and offline mode indicator
 */

import { Cloud, CloudOff, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useOfflineSync } from "@/hooks/useOfflineSync";

export function OfflineIndicator() {
  const { isOnline, pendingCount, isSyncing } = useOfflineSync();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant={isOnline ? "secondary" : "destructive"}
            className="flex items-center space-x-1"
          >
            {isOnline ? (
              isSyncing ? (
                <>
                  <Cloud className="h-3 w-3 animate-pulse" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3 w-3" />
                  <span>{pendingCount} pending</span>
                </>
              )
            ) : (
              <>
                <CloudOff className="h-3 w-3" />
                <span>Offline</span>
              </>
            )}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          {isOnline ? (
            <p>
              {isSyncing
                ? "Syncing changes with server..."
                : `${pendingCount} changes waiting to sync`}
            </p>
          ) : (
            <p>You're offline. Changes will sync when you reconnect.</p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
