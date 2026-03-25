import { useNetworkStatus } from '@/hooks/useOffline';
import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { cn } from '@/lib/utils';
import { Box } from "@mui/material";

export function OfflineIndicator() {
    const { isOnline, pendingRequests } = useNetworkStatus();

    if (isOnline && pendingRequests === 0) {
        return null; // Don't show anything when online and no pending requests
    }

    return (
        <Box
            sx={{
                position: 'fixed', top: 16, right: 16, zIndex: 50, px: 2, py: 1, borderRadius: 2, boxShadow: 3,
                display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500,
                transition: 'all 300ms',
                bgcolor: isOnline ? 'info.main' : 'error.main', color: 'white',
            }}
        >
            {isOnline ? (
                <>
                    <CloudIcon sx={{ height: 16, width: 16, animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }} />
                    <span>Syncing {pendingRequests} item{pendingRequests !== 1 ? 's' : ''}...</span>
                </>
            ) : (
                <>
                    <WifiOffIcon sx={{ height: 16, width: 16 }} />
                    <span>You're offline</span>
                    {pendingRequests > 0 && (
                        <Box component="span" sx={{ ml: 0.5, px: 1, py: 0.25, borderRadius: '50%', fontSize: '0.75rem', bgcolor: 'rgba(255,255,255,0.2)' }}>
                            {pendingRequests} pending
                        </Box>
                    )}
                </>
            )}
        </Box>
    );
}

/**
 * Enhanced offline banner for prominent display
 */
export function OfflineBanner() {
    const { isOnline, pendingRequests } = useNetworkStatus();

    if (isOnline) return null;

    return (
        <Box sx={{ bgcolor: 'error.main', color: 'white', p: 2 }}>
            <Box sx={{ maxWidth: 'lg', mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <CloudOffIcon sx={{ height: 20, width: 20 }} />
                    <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>You're currently offline</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', opacity: 0.9 }}>
                            Changes will sync automatically when you reconnect
                            {pendingRequests > 0 && ` (${pendingRequests} pending)`}
                        </Box>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
}

/**
 * Compact status indicator for mobile
 */
export function NetworkStatusBadge() {
    const { isOnline } = useNetworkStatus();

    return (
        <Box
            sx={{
                display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, py: 0.5, borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 500,
                bgcolor: isOnline ? 'success.light' : 'error.light', color: isOnline ? 'success.dark' : 'error.dark',
            }}
        >
            {isOnline ? (
                <>
                    <WifiIcon sx={{ height: 12, width: 12 }} />
                    <span>Online</span>
                </>
            ) : (
                <>
                    <WifiOffIcon sx={{ height: 12, width: 12 }} />
                    <span>Offline</span>
                </>
            )}
        </Box>
    );
}
