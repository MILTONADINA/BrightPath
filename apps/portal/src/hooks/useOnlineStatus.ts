import { useState, useEffect } from 'react';

/**
 * Connectivity only. LB-18 (FIRST_SCHOOL_PORTAL_V1 section 6): the portal is
 * online-only and admits no replay queue, so reconnecting triggers nothing.
 */
export function useOnlineStatus() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);

    useEffect(() => {
      const handleOnline = () => {
        setIsOnline(true);
      };

      const handleOffline = () => {
        setIsOnline(false);
      };

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }, []);

    return isOnline;
}
