import { useNetworkStatus } from '@/hooks/useOffline';
import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { cn } from '@/lib/utils';

export function OfflineIndicator() {
    const { isOnline, pendingRequests } = useNetworkStatus();

    if (isOnline && pendingRequests === 0) {
        return null; // Don't show anything when online and no pending requests
    }

    return (
        <div
            className={cn(
                'fixed top-4 right-4 z-50 px-4 py-2 rounded-lg shadow-lg',
                'flex items-center gap-2 text-sm font-medium',
                'transition-all duration-300 animate-in slide-in-from-top-2',
                isOnline ? 'bg-blue-500 text-white' : 'bg-destructive text-destructive-foreground'
            )}
        >
            {isOnline ? (
                <>
                    <CloudIcon className="h-4 w-4 animate-pulse" />
                    <span>Syncing {pendingRequests} item{pendingRequests !== 1 ? 's' : ''}...</span>
                </>
            ) : (
                <>
                    <WifiOffIcon className="h-4 w-4" />
                    <span>You're offline</span>
                    {pendingRequests > 0 && (
                        <span className="ml-1 px-2 py-0.5 bg-white/20 rounded-full text-xs">
                            {pendingRequests} pending
                        </span>
                    )}
                </>
            )}
        </div>
    );
}

/**
 * Enhanced offline banner for prominent display
 */
export function OfflineBanner() {
    const { isOnline, pendingRequests } = useNetworkStatus();

    if (isOnline) return null;

    return (
        <div className="bg-destructive text-destructive-foreground p-4">
            <div className="container mx-auto flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <CloudOffIcon className="h-5 w-5" />
                    <div>
                        <p className="font-medium">You're currently offline</p>
                        <p className="text-sm opacity-90">
                            Changes will sync automatically when you reconnect
                            {pendingRequests > 0 && ` (${pendingRequests} pending)`}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Compact status indicator for mobile
 */
export function NetworkStatusBadge() {
    const { isOnline } = useNetworkStatus();

    return (
        <div
            className={cn(
                'inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium',
                isOnline ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
            )}
        >
            {isOnline ? (
                <>
                    <WifiIcon className="h-3 w-3" />
                    <span>Online</span>
                </>
            ) : (
                <>
                    <WifiOffIcon className="h-3 w-3" />
                    <span>Offline</span>
                </>
            )}
        </div>
    );
}
