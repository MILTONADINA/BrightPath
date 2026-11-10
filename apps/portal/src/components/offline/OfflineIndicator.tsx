import { useState, useEffect } from 'react';
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { isOffline, enableOfflineMode, disableOfflineMode } from '@/lib/offlineMode';
import { Alert } from "@mui/material";

/**
 * Global offline banner (feature 27 US-27.2, Screen Requirements). The portal
 * is online-only in release 1 (LB-18): nothing is queued or saved on the
 * device, and the banner says so. Non-modal, announced politely, never steals
 * focus, and states the condition in text, not by colour alone.
 */
export const OFFLINE_BANNER_TEXT = 'You are offline. Nothing is saved on this device.';

export function OfflineIndicator() {
  const [offline, setOffline] = useState(isOffline());

  useEffect(() => {
    const handleOnline = () => {
      disableOfflineMode();
      setOffline(false);
    };
    const handleOffline = () => {
      enableOfflineMode();
      setOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!offline) {
    return null;
  }

  return (
    <Alert
      severity="warning"
      role="status"
      aria-live="polite"
      icon={<WifiOffIcon fontSize="small" />}
      sx={{ position: 'fixed', bottom: 16, insetInlineEnd: 16, zIndex: 'snackbar', boxShadow: 3, maxWidth: 360 }}
    >
      {OFFLINE_BANNER_TEXT}
    </Alert>
  );
}
