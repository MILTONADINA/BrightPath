/**
 * Feature 80 posture view: shared state parts. Every status carries text and
 * an icon (no colour-only status, WCAG 2.2 AA 1.4.1).
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import { asPostureError } from './security-posture-api';
import { COPY, type StatusTone } from './security-posture-model';

const TONE = {
  pass: { color: 'success', icon: <CheckCircleOutlineIcon aria-hidden /> },
  fail: { color: 'error', icon: <ErrorOutlineIcon aria-hidden /> },
  warn: { color: 'warning', icon: <WarningAmberIcon aria-hidden /> },
  info: { color: 'default', icon: <InfoOutlinedIcon aria-hidden /> },
} as const;

export function StatusChip({ tone, label }: { tone: StatusTone; label: string }) {
  const { color, icon } = TONE[tone];
  return <Chip size="small" variant="outlined" color={color} icon={icon} label={label} />;
}

export function OfflineBanner() {
  return (
    <Alert severity="warning" icon={<WifiOffIcon aria-hidden />} role="status">
      {COPY.offline}
    </Alert>
  );
}

export function PanelSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="progressbar" aria-label={label} aria-busy="true">
      <Skeleton variant="text" width="40%" sx={{ fontSize: '1.25rem' }} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={36} sx={{ my: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

/** Error alert that always shows the correlation id sent with the failed call. */
export function PostureErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const posture = asPostureError(error);
  const throttled = posture?.status === 429;
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            {COPY.retry}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{COPY.errorTitle}</AlertTitle>
      <Typography variant="body2">{throttled ? COPY.throttled : COPY.errorBody}</Typography>
      {posture && (
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          {COPY.correlation}:{' '}
          <Box component="code" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {posture.requestId}
          </Box>
        </Typography>
      )}
    </Alert>
  );
}

export function DeniedPage() {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: 8, px: 2 }}>
      <BlockIcon aria-hidden sx={{ fontSize: 48, color: 'text.secondary' }} />
      <Typography component="h1" variant="h5">
        {COPY.deniedTitle}
      </Typography>
      <Typography sx={{ color: 'text.secondary', maxWidth: 520 }}>{COPY.deniedBody}</Typography>
    </Stack>
  );
}

/** Monospace, wrap-safe rendering for digests and fingerprint prefixes (readable at 360 px). */
export function Mono({ children }: { children: string }) {
  return (
    <Box component="code" sx={{ fontFamily: 'monospace', fontSize: '0.8125rem', wordBreak: 'break-all' }}>
      {children}
    </Box>
  );
}
