import React from 'react';
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useOnlineStatus } from '@/hooks/use-online-status';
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
        <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom">
            <Alert className={isOnline ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}>
                <div className="flex items-center gap-2">
                    {isOnline ? (
                        <WifiIcon className="h-4 w-4 text-green-600" />
                    ) : (
                        <WifiOffIcon className="h-4 w-4 text-orange-600" />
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
                </div>
            </Alert>
        </div>
    );
}
