import { useState, useEffect } from 'react';

export function useOnlineStatus() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);

    useEffect(() => {
        const handleOnline = () => {
            setIsOnline(true);
            // Trigger background sync when connection is restored
            if ('serviceWorker' in navigator && 'sync' in self.registration) {
                navigator.serviceWorker.ready.then((registration) => {
                    return registration.sync.register('sync-pending-operations');
                });
            }
        };

        const handleOffline = () => {
            setIsOnline(false);
            // Connection lost - offline mode activated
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
