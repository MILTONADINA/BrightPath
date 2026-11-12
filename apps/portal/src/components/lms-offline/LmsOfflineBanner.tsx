/**
 * Release-1 LMS offline banner (feature 69, US-69.1, FR-001, FR-006; LB-18).
 *
 * Persistent while the browser is offline, with the exact spec text. It
 * claims nothing about saving, queueing or syncing: the portal is online-only
 * and keeps unsaved form text in memory only. Changes are announced through
 * an always-mounted polite live region; focus moves to the banner when it
 * appears only if nothing else holds focus, so a learner typing in a form is
 * never pulled out of it (WCAG 2.2 AA focus management without a trap).
 */
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import { visuallyHidden } from '@mui/utils';
import { useLmsOffline } from '@/hooks/useLmsOffline';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';

function nothingFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement;
  return active === null || active === document.body;
}

export function LmsOfflineBanner() {
  const { isOffline, lastChange } = useLmsOffline();
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lastChange === 'went_offline' && nothingFocused()) {
      bannerRef.current?.focus();
    }
  }, [lastChange]);

  const announcement = isOffline
    ? LMS_OFFLINE_COPY.offlineBanner
    : lastChange === 'came_online'
      ? LMS_OFFLINE_COPY.backOnline
      : '';

  return (
    <Box data-testid="lms-offline-banner-region">
      <Box
        component="span"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        sx={visuallyHidden}
        data-testid="lms-offline-live-region"
      >
        {announcement}
      </Box>
      {isOffline && (
        <Alert
          ref={bannerRef}
          tabIndex={-1}
          // MUI's default role="alert" is assertive; the polite live region
          // above announces the change, so the banner is a labelled region.
          role="region"
          aria-label="Connection status"
          severity="warning"
          icon={<WifiOffIcon fontSize="inherit" aria-hidden="true" />}
          data-testid="lms-offline-banner"
          sx={{
            alignItems: 'flex-start',
            minHeight: 48,
            fontSize: '1rem',
            lineHeight: 1.5,
            overflowWrap: 'anywhere',
            '& .MuiAlert-message': { minWidth: 0, flex: '1 1 auto' },
            '&:focus-visible': {
              outline: '3px solid',
              outlineColor: 'warning.dark',
              outlineOffset: 2,
            },
          }}
        >
          <Box component="span" data-testid="lms-offline-banner-text">
            {LMS_OFFLINE_COPY.offlineBanner}
          </Box>
        </Alert>
      )}
    </Box>
  );
}

export default LmsOfflineBanner;
