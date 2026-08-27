
import { useState, useEffect } from 'react';
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { isOffline, enableOfflineMode, disableOfflineMode } from '@/lib/offlineMode';
import { Box } from "@mui/material";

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
    <Box sx={{ position: 'fixed', bottom: 16, right: 16, bgcolor: 'error.main', color: 'error.contrastText', p: 1.5, borderRadius: '50%', boxShadow: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
      <WifiOffIcon sx={{ fontSize: 18 }} />
      <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Offline</Box>
    </Box>
  );
}
