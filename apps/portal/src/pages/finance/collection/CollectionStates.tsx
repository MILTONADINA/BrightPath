/**
 * The FR-007 screen states shared by every feature-19 collection screen:
 * loading (skeleton, layout kept), empty, error with request id, offline
 * banner (nothing queued, cached or replayed), denied, disabled, conflict.
 * Status text is in live regions; nothing relies on colour alone.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import type { ReactNode } from 'react';
import type { CollectionFailure } from './collection-errors';
import type { CollectionMoney } from './collection-types';
import { formatCollectionMoney, moneyAccessibleName } from './collection-money';
import { TARGET_SX } from './CollectionStates.helpers';

export function CollectionLoading({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={48} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

export function CollectionEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 4 }}>
      <InboxOutlinedIcon aria-hidden="true" sx={{ fontSize: 40, color: 'text.secondary' }} />
      <Typography variant="h6" component="p">{title}</Typography>
      {children && <Typography color="text.secondary">{children}</Typography>}
    </Box>
  );
}

export function CollectionOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" icon={<WifiOffIcon />} role="status" aria-live="polite" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Nothing is saved, queued or sent while you are offline. Actions are paused until you
      reconnect. Unsaved details on this page are lost if you close it.
    </Alert>
  );
}

/**
 * PREFLIGHT G5.2: "Saved" requires the server's 2xx. While an effect is in
 * flight the screen says nothing counts as done yet; otherwise it says typed
 * input lives only on this page and is lost with the tab or the device.
 */
export function CollectionCommitNotices({ running }: { running: boolean }) {
  if (running) {
    return (
      <Alert severity="info" role="status" data-testid="collection-pending" sx={{ mb: 2 }}>
        Waiting for the server to confirm. Nothing counts as done until it does.
      </Alert>
    );
  }
  return (
    <Alert severity="info" variant="outlined" role="note" data-testid="collection-unsaved-notice" sx={{ mb: 2 }}>
      Not yet confirmed: what you typed here is only on this page. Closing or reloading this tab, or losing this device,
      loses it.
    </Alert>
  );
}

/** Denied, disabled, conflict, validation, indeterminate and error states. */
export function CollectionFailureNotice({
  failure,
  onRetry,
  retryLabel = 'Try again',
}: {
  failure: CollectionFailure;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const severity =
    failure.kind === 'denied' || failure.kind === 'disabled'
      ? 'info'
      : failure.kind === 'conflict' || failure.kind === 'indeterminate' || failure.kind === 'offline'
        ? 'warning'
        : 'error';
  const title = {
    offline: 'Offline',
    indeterminate: 'Not confirmed yet',
    denied: 'Not permitted',
    disabled: 'Not enabled',
    not_found: 'Not found',
    conflict: 'Changed by someone else',
    validation: 'Check the details',
    rate_limited: 'Please wait',
    server: 'Could not load',
  }[failure.kind];
  const canRetry = onRetry && failure.kind !== 'denied' && failure.kind !== 'disabled';
  return (
    <Alert
      severity={severity}
      role="alert"
      icon={failure.kind === 'denied' || failure.kind === 'disabled' ? <LockOutlinedIcon /> : undefined}
      action={
        canRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>
            {retryLabel}
          </Button>
        ) : undefined
      }
      sx={{ mb: 2 }}
    >
      <AlertTitle>{title}</AlertTitle>
      {failure.message}
      {failure.requestId && (
        <Typography variant="body2" component="span" sx={{ display: 'block', mt: 0.5 }}>
          Request reference for support: <Box component="code">{failure.requestId}</Box>
        </Typography>
      )}
    </Alert>
  );
}

/** Amount with its currency, read correctly by screen readers. */
export function MoneyText({
  money,
  variant = 'body1',
}: {
  money: CollectionMoney | null | undefined;
  variant?: 'body1' | 'body2' | 'h6' | 'h5';
}) {
  return (
    <Typography variant={variant} component="span" aria-label={moneyAccessibleName(money)}>
      {formatCollectionMoney(money)}
    </Typography>
  );
}
