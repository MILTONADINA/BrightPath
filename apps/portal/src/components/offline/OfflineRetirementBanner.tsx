import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import { disableOfflineMode, enableOfflineMode, isOffline } from '@/lib/offlineMode';

/**
 * Feature 39 FR-002 / Screen Requirements (portal, LB-18): the portal is
 * online-only. When the browser reports it is offline, a full-width message
 * states plainly that nothing was saved and that unsaved input on this device
 * will be lost. Nothing is queued for later, and no "will sync" promise is
 * made. The message is announced to screen readers (role=status, polite live
 * region) and is carried by an icon plus text, never by colour alone.
 *
 * Interface connectivity is only a hint (FR-002): the message appears on the
 * hint, and it never claims that a write succeeded.
 */
export const OFFLINE_RETIREMENT_TITLE = 'You are offline.';
export const OFFLINE_RETIREMENT_BODY =
  'Nothing was saved. Unsaved input on this device will be lost.';

function initiallyOffline(): boolean {
  if (isOffline()) return true;
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function OfflineRetirementBanner() {
  const [offline, setOffline] = useState<boolean>(initiallyOffline);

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

  return (
    // The live region stays mounted so the change to offline is announced.
    <Box role="status" aria-live="polite" aria-atomic="true" data-testid="offline-retirement-status">
      {offline ? (
        <Box
          data-testid="offline-retirement-banner"
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: (theme) => theme.zIndex.appBar + 1,
            width: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 1.5,
            px: { xs: 2, sm: 3 },
            py: 1.5,
            bgcolor: 'warning.light',
            color: 'warning.contrastText',
            // A visible border keeps the state legible without colour.
            borderBottom: 3,
            borderColor: 'text.primary',
          }}
        >
          <WifiOffIcon aria-hidden="true" sx={{ mt: 0.25, flexShrink: 0, color: 'text.primary' }} />
          <Typography component="p" variant="body2" sx={{ color: 'text.primary', m: 0 }}>
            <Box component="strong" sx={{ fontWeight: 700 }}>
              {OFFLINE_RETIREMENT_TITLE}
            </Box>{' '}
            {OFFLINE_RETIREMENT_BODY}
          </Typography>
        </Box>
      ) : null}
    </Box>
  );
}

export default OfflineRetirementBanner;
