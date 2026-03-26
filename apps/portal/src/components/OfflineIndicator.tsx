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
        <Box className="animate-in slide-in-from-bottom" sx={{ position: 'fixed', bottom: 2, right: 2, zIndex: 50 }}>
            <Alert className={isOnline ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {isOnline ? (
                        <WifiIcon sx={{  color: 'success.main' ,  height: '16px', width: '16px'  }} />
                    ) : (
                        <WifiOffIcon sx={{  color: 'warning.main' ,  height: '16px', width: '16px'  }} />
                    )}
                    <AlertDescription className={isOnline ? 'text-green-800' : 'text-orange-800'}>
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
