/**
 * Offline Indicator Component
 * Shows sync status and offline mode indicator
 */

import { Cloud, CloudOff, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useOfflineSync } from "@/hooks/useOfflineSync";

export function OfflineIndicator() {
  const { isOnline, pendingCount, isSyncing } = useOfflineSync();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  const getTitle = () => {
    if (!isOnline) {
      return "You're offline. Changes will sync when you reconnect.";
    }
    if (isSyncing) {
      return "Syncing changes with server...";
    }
    return `${pendingCount} changes waiting to sync`;
  };

  return (
    <Badge
      variant={isOnline ? "secondary" : "destructive"}
      className="flex items-center space-x-1"
      title={getTitle()}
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
  );
}
