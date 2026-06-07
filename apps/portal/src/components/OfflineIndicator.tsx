import React from 'react';
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import Box from "@mui/material/Box";
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function OfflineIndicator() {
    const isOnline = useOnlineStatus();
    const [showOfflineAlert, setShowOfflineAlert] = React.useState(!isOnline);

    React.useEffect(() => {
        if (!isOnline) {
            setShowOfflineAlert(true);
        } else {
            // Show "Back online" message briefly
            const timer = setTimeout(() => setShowOfflineAlert(false), 3000);
            return () => clearTimeout(timer);
        }
    }, [isOnline]);

    if (!showOfflineAlert) return null;

    return (
        <Box sx={{ position: 'fixed', bottom: 2, right: 2, zIndex: 50, '@keyframes slideInFromBottom': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } }, animation: 'slideInFromBottom 0.3s ease-out' }}>
            <Alert sx={isOnline ? { bgcolor: 'success.light', borderColor: 'success.light' } : { bgcolor: 'warning.light', borderColor: 'warning.light' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {isOnline ? (
                        <WifiIcon sx={{  color: 'success.main' ,  height: '16px', width: '16px'  }} />
                    ) : (
                        <WifiOffIcon sx={{  color: 'warning.main' ,  height: '16px', width: '16px'  }} />
                    )}
                    <AlertDescription sx={{ color: isOnline ? 'success.main' : 'warning.main' }}>
                        {isOnline ? (
                            <>
                                <strong>Back online!</strong> Syncing changes...
                            </>
                        ) : (
                            <>
                                <strong>Offline mode</strong> - Changes will sync when connection returns
                            </>
                        )}
                    </AlertDescription>
                </Box>
            </Alert>
        </Box>
    );
}
