/**
 * Offline Indicator Component
 * Shows connectivity and backend health. The portal is online-only (LB-18):
 * nothing is queued while offline, so there is no pending or syncing state.
 */

import { Badge } from "@/components/ui/badge";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import { useNetworkStatus } from "@/hooks/useOffline";
import { useBackendHealth } from "@/hooks/queries/useBackendHealth";

export function OfflineIndicator() {
  const { isOnline } = useNetworkStatus();

  const { data: healthData } = useBackendHealth();
  const isBackendUnhealthy = healthData?.status === 'error';

  if (isOnline && !isBackendUnhealthy) {
    return null;
  }

  const title = !isOnline
    ? "You're offline. Nothing is saved until you reconnect."
    : "Backend connection lost. Some features may be unavailable.";

  return (
    <Badge
      variant="destructive"
      sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 0.5 }}
      title={title}
    >
      <CloudOffIcon sx={{ height: 12, width: 12 }} />
      <span>{isOnline ? 'Backend Offline' : 'Offline'}</span>
    </Badge>
  );
}
