/**
 * Support Elevation Banner (feature 82, FR-011)
 *
 * Platform/support access is time-bound: the banner shows the remaining time
 * (announced politely via aria-live at minute granularity) and, once the
 * server-clocked expiry passes or NestJS answers AUTH.SUPPORT_ELEVATION.EXPIRED,
 * switches to an expired state that blocks every action behind it. Ending the
 * session stays available. A missing expiry is treated as expired: a null
 * `expires_at` is never non-expiring.
 *
 * Status is conveyed by text and icon, never by colour alone.
 */

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import TimerIcon from '@mui/icons-material/Timer';
import TimerOffIcon from '@mui/icons-material/TimerOff';
import { subscribeSupportElevationExpired } from '@/lib/api/step-up-signal';
import { remainingMs, formatRemaining } from './SupportElevationBanner.helpers';

export interface SupportElevationStartResponse {
  elevated: boolean;
  reason: string | null;
  session: {
    id: string;
    admin_id?: string;
    target_user_id: string;
    target_tenant_id?: string | null;
    started_at: string;
    expires_at: string | null;
  };
}

/** Coarse announcement text so screen readers are not flooded every second. */
function announcement(ms: number): string {
  if (ms <= 0) return 'Support access has expired. Actions are blocked.';
  const minutes = Math.ceil(ms / 60000);
  return minutes <= 1
    ? 'Less than 1 minute of support access remains.'
    : `${minutes} minutes of support access remain.`;
}

/* ---------------------------------------------------------------------------
 * Banner
 * ------------------------------------------------------------------------- */

export interface SupportElevationBannerProps {
  targetName: string;
  /** Server-clocked expiry (ISO). Null or missing means expired. */
  expiresAt: string | null;
  onExit: () => void;
  exiting?: boolean;
  /** Injected for tests. */
  now?: () => number;
}

export const SUPPORT_ELEVATION_BANNER_HEIGHT = 40;

export function SupportElevationBanner({
  targetName,
  expiresAt,
  onExit,
  exiting = false,
  now = Date.now,
}: SupportElevationBannerProps) {
  const [currentTime, setCurrentTime] = useState(() => now());
  const [serverExpired, setServerExpired] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(now()), 1000);
    return () => clearInterval(interval);
  }, [now]);

  useEffect(() => subscribeSupportElevationExpired(() => setServerExpired(true)), []);

  // A new elevation (new expiry) clears a previous server-expired verdict.
  useEffect(() => setServerExpired(false), [expiresAt]);

  const left = serverExpired ? 0 : remainingMs(expiresAt, currentTime);
  const expired = left <= 0;
  // Text changes only at minute granularity, so aria-live announces rarely.
  const spoken = announcement(left);

  return (
    <>
      <Box
        role="region"
        aria-label="Support access"
        data-testid="support-elevation-banner"
        data-state={expired ? 'expired' : 'active'}
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1400,
          minHeight: SUPPORT_ELEVATION_BANNER_HEIGHT,
          px: 2,
          py: 1,
          bgcolor: expired ? 'error.main' : 'warning.main',
          color: expired ? 'error.contrastText' : 'warning.contrastText',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            maxWidth: '80rem',
            mx: 'auto',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            {expired ? <TimerOffIcon aria-hidden /> : <TimerIcon aria-hidden />}
            <Typography
              component="span"
              sx={{ fontWeight: 500, fontSize: { xs: '0.875rem', sm: '1rem' } }}
            >
              {expired ? 'Support access expired' : 'Support access'}: <strong>{targetName}</strong>
            </Typography>
            {!expired && (
              <Typography component="span" aria-hidden sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRemaining(left)} left
              </Typography>
            )}
            <Typography
              component="span"
              sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: '0.875rem' }}
            >
              All actions are logged
            </Typography>
          </Box>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            onClick={onExit}
            disabled={exiting}
            startIcon={<CloseIcon />}
          >
            {exiting ? 'Exiting...' : 'Exit support access'}
          </Button>
        </Box>
        <Box
          aria-live="polite"
          aria-atomic="true"
          data-testid="support-elevation-live"
          sx={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
          }}
        >
          {spoken}
        </Box>
      </Box>

      {expired && (
        <Box
          data-testid="support-elevation-expired-blocker"
          sx={{
            position: 'fixed',
            inset: 0,
            top: SUPPORT_ELEVATION_BANNER_HEIGHT,
            zIndex: 1399,
            bgcolor: 'rgba(0,0,0,0.55)',
            display: 'grid',
            placeItems: 'center',
            p: 2,
          }}
        >
          <Box
            role="alert"
            sx={{
              bgcolor: 'background.paper',
              color: 'text.primary',
              p: 3,
              borderRadius: 2,
              maxWidth: 420,
            }}
          >
            <Typography variant="h6" component="h2" gutterBottom>
              Support access has expired
            </Typography>
            <Typography variant="body2">
              Actions are blocked. Exit support access and start a new, approved session if you
              still need it.
            </Typography>
          </Box>
        </Box>
      )}
    </>
  );
}

export default SupportElevationBanner;
