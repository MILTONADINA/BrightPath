/**
 * Shared screen states for the boarding custody screens: loading, empty,
 * error with retry, denied (indistinguishable from not found), not enabled,
 * online-only and not-confirmed. MUI v7 only; text plus icon, never colour
 * alone; async outcomes are announced through live regions.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import { msg } from './custody-messages';
import { custodyErrorCode, readErrorKind } from './custody-request';

const TARGET = { minHeight: 48, minWidth: 48 } as const;

export function CustodyLoading({ label }: { label?: string }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, py: 6 }}
    >
      <CircularProgress size={28} aria-hidden="true" />
      <Typography>{label ?? msg('state.loading')}</Typography>
    </Box>
  );
}

export function CustodyEmpty({ text }: { text: string }) {
  return (
    <Box
      role="status"
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 4, paddingInline: 2, color: 'text.secondary' }}
    >
      <InboxOutlinedIcon aria-hidden="true" />
      <Typography>{text}</Typography>
    </Box>
  );
}

export function CustodyDenied() {
  return (
    <Alert severity="info" icon={<LockOutlinedIcon />} role="alert" data-testid="custody-denied">
      <AlertTitle>{msg('state.denied.title')}</AlertTitle>
      {msg('state.denied.body')}
    </Alert>
  );
}

export function CustodyUnavailable() {
  return (
    <Alert severity="info" role="alert" data-testid="custody-unavailable">
      <AlertTitle>{msg('state.unavailable.title')}</AlertTitle>
      {msg('state.unavailable.body')}
    </Alert>
  );
}

export function CustodyErrorRetry({ error, onRetry }: { error?: unknown; onRetry: () => void }) {
  const code = custodyErrorCode(error);
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid="custody-error"
      action={
        <Button color="inherit" onClick={onRetry} sx={TARGET}>
          {msg('state.retry')}
        </Button>
      }
    >
      <AlertTitle>{msg('state.error.title')}</AlertTitle>
      {msg('state.error.body')}
      {code ? (
        <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
          {msg('state.supportRef')}: {code}
        </Typography>
      ) : null}
    </Alert>
  );
}

/** One read failure, rendered as denied, not enabled, or error with retry. */
export function CustodyReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const kind = readErrorKind(error);
  if (kind === 'denied') return <CustodyDenied />;
  if (kind === 'unavailable') return <CustodyUnavailable />;
  return <CustodyErrorRetry error={error} onRetry={onRetry} />;
}

/** The physical-procedure notice: rendered in every state of every screen. */
export function SafeguardingNotice() {
  return (
    <Alert
      severity="warning"
      icon={<ShieldOutlinedIcon />}
      data-testid="safeguarding-notice"
      sx={{ mb: 2 }}
    >
      {msg('notice.physicalProcedure')}
    </Alert>
  );
}

export function OnlineOnlyBanner({ online }: { online: boolean }) {
  if (online) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {msg('state.onlineOnlyHint')}
      </Typography>
    );
  }
  return (
    <Alert severity="warning" icon={<WifiOffIcon />} role="alert" data-testid="offline-banner" sx={{ mb: 2 }}>
      {msg('offline.onlineOnly')}
    </Alert>
  );
}

export function NotConfirmedAlert({ onRetry, disabled }: { onRetry: () => void; disabled?: boolean }) {
  return (
    <Alert
      severity="warning"
      role="alert"
      data-testid="not-confirmed"
      action={
        <Button color="inherit" onClick={onRetry} disabled={disabled} sx={TARGET}>
          {msg('state.retry')}
        </Button>
      }
    >
      {msg('state.notConfirmed')}
    </Alert>
  );
}

export function LoadMoreButton({
  hasMore,
  loading,
  onClick,
}: {
  hasMore: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  if (!hasMore) return null;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
      <Button variant="outlined" onClick={onClick} disabled={loading} sx={TARGET}>
        {msg('state.loadMore')}
      </Button>
    </Box>
  );
}
