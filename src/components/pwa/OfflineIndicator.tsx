/**
 * Offline Indicator Component
 * Shows sync status and offline mode indicator
 */

import { Badge } from "@/components/ui/badge";
import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import ErrorIcon from "@mui/icons-material/Error";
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
            <CloudIcon className="h-3 w-3 animate-pulse" />
            <span>Syncing...</span>
          </>
        ) : (
          <>
            <ErrorIcon className="h-3 w-3" />
            <span>{pendingCount} pending</span>
          </>
        )
      ) : (
        <>
          <CloudOffIcon className="h-3 w-3" />
          <span>Offline</span>
        </>
      )}
    </Badge>
  );
}
