/**
 * Visible boundary for a tertiary exam view (US-87.12): either the cached
 * stamp ("Last updated" plus expiry, with a stale warning) or the explicit
 * connected-only / denied path. Status is text plus icon, never colour only.
 */
import { Alert, AlertTitle } from '@mui/material';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import HistoryIcon from '@mui/icons-material/History';
import LockIcon from '@mui/icons-material/Lock';
import type { TertiaryExamCacheReadResult } from './view-cache';

function formatInstant(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function CachedViewStamp({ result }: { result: TertiaryExamCacheReadResult }) {
  if (result.status === 'hit') {
    return (
      <Alert severity={result.stale ? 'warning' : 'info'} icon={<HistoryIcon />} role="status">
        <AlertTitle>{result.stale ? 'Saved copy (may be out of date)' : 'Saved copy'}</AlertTitle>
        Last updated {formatInstant(result.lastUpdated)}. Expires {formatInstant(result.expiresAt)}.
        Version {result.policyVersion}. Changes cannot be made from a saved copy.
      </Alert>
    );
  }
  if (result.status === 'denied_binding') {
    return (
      <Alert severity="error" icon={<LockIcon />} role="alert">
        <AlertTitle>Saved copy removed</AlertTitle>
        The saved copy belonged to a different account or school and was removed. Connect to load
        this view.
      </Alert>
    );
  }
  return <ConnectedOnlyNotice />;
}

export function ConnectedOnlyNotice({ offline = false }: { offline?: boolean }) {
  return (
    <Alert severity={offline ? 'warning' : 'info'} icon={<CloudOffIcon />} role="status">
      <AlertTitle>{offline ? 'You are offline' : 'Connected view only'}</AlertTitle>
      {offline
        ? 'This view needs a connection and has no saved copy. Nothing was submitted or saved. Reconnect to continue.'
        : 'This view is not saved for offline use. Decisions, publication and custody records are only made while connected.'}
    </Alert>
  );
}
