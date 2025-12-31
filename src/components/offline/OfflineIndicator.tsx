
import { useState, useEffect } from 'react';
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { isOffline, enableOfflineMode, disableOfflineMode } from '@/lib/offlineMode';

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
    <div className="fixed bottom-4 right-4 bg-destructive text-destructive-foreground p-3 rounded-full shadow-lg flex items-center gap-2">
      <WifiOffIcon size={18} />
      <span className="text-sm font-medium">Offline</span>
    </div>
  );
}
