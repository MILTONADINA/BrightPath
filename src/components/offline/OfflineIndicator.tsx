
import { useState, useEffect } from 'react';
import { isOffline, enableOfflineMode, disableOfflineMode } from '@/lib/offlineMode';
import { Wifi, WifiOff } from 'lucide-react';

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
      <WifiOff size={18} />
      <span className="text-sm font-medium">Offline</span>
    </div>
  );
}
