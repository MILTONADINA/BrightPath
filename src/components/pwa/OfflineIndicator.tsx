/**
 * Offline Indicator Component
 * Shows sync status and offline mode indicator
 */

import { Badge } from "@/components/ui/badge";
import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import ErrorIcon from "@mui/icons-material/Error";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { useBackendHealth } from "@/hooks/queries/useBackendHealth";

export function OfflineIndicator() {
  const { isOnline, pendingCount, isSyncing } = useOfflineSync();

  const { data: healthData } = useBackendHealth();
  const isBackendUnhealthy = healthData?.status === 'error';

  if (isOnline && pendingCount === 0 && !isBackendUnhealthy) {
    return null;
  }

  const getTitle = () => {
    if (!isOnline) {
      return "You're offline. Changes will sync when you reconnect.";
    }
    if (isBackendUnhealthy) {
      return "Backend connection lost. Some features may be unavailable.";
    }
    if (isSyncing) {
      return "Syncing changes with server...";
    }
    return `${pendingCount} changes waiting to sync`;
  };

  return (
    <Badge
      variant={isOnline && !isBackendUnhealthy ? "secondary" : "destructive"}
      sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 0.5 }}
      title={getTitle()}
    >
      {!isOnline ? (
        <>
          <CloudOffIcon sx={{ height: 12, width: 12 }} />
          <span>Offline</span>
        </>
      ) : isBackendUnhealthy ? (
        <>
          <CloudOffIcon sx={{ height: 12, width: 12 }} />
          <span>Backend Offline</span>
        </>
      ) : isSyncing ? (
        <>
          <CloudIcon sx={{ height: 12, width: 12, animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }} />
          <span>Syncing...</span>
        </>
      ) : (
        <>
          <ErrorIcon sx={{ height: 12, width: 12 }} />
          <span>{pendingCount} pending</span>
        </>
      )}
    </Badge>
  );
}
