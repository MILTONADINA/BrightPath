import { useState, useEffect } from 'react';

export function useOnlineStatus() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);

    useEffect(() => {
        const handleOnline = () => {
            setIsOnline(true);
            // Trigger background sync when connection is restored.
            // Guard via the ready registration — `self.registration` does not
            // exist in window scope, so feature-detect on the registration itself.
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then((registration) => {
                    if ('sync' in registration) {
                        return (registration as ServiceWorkerRegistration & {
                            sync: { register: (tag: string) => Promise<void> };
                        }).sync.register('sync-pending-operations');
                    }
                }).catch(() => {
                    // Background sync is best-effort; queued work is retried by the app-level sync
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
