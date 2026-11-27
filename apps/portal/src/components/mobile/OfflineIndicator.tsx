import { useNetworkStatus } from '@/hooks/useOffline';
import CloudOffIcon from "@mui/icons-material/CloudOff";
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";

import { Box } from "@mui/material";

/** The portal is online-only (LB-18): offline means nothing is saved, so say so. */
export function OfflineIndicator() {
    const { isOnline } = useNetworkStatus();

    if (isOnline) {
        return null;
    }

    return (
        <Box
            sx={{
                position: 'fixed', top: 16, right: 16, zIndex: 50, px: 2, py: 1, borderRadius: 2, boxShadow: 3,
                display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500,
                transition: 'all 300ms',
                bgcolor: 'error.main', color: 'white',
            }}
        >
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <span>You're offline</span>
        </Box>
    );
}

/**
 * Enhanced offline banner for prominent display
 */
export function OfflineBanner() {
    const { isOnline } = useNetworkStatus();

    if (isOnline) return null;

    return (
        <Box sx={{ bgcolor: 'error.main', color: 'white', p: 2 }}>
            <Box sx={{ maxWidth: 'lg', mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <CloudOffIcon sx={{ height: 20, width: 20 }} />
                    <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>You're currently offline</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', opacity: 0.9 }}>
                            Nothing is saved while you are offline. Reconnect and try again.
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
