/**
 * Shared screen states for the feature 24 settings screens (FR-007): loading,
 * empty, error with request id, offline (nothing queued), denied and disabled.
 * States are conveyed by text and icon, never colour alone, and announced to
 * screen readers through role="status" / role="alert".
 */
import { useEffect, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { localePolicyErrorKind, localePolicyRequestId } from '@/lib/api/locale-policy';

export const OFFLINE_NOTICE =
  'You are offline. Nothing is saved or queued on this device. Unsaved changes are lost if you close this tab.';

/** Online flag that follows the browser's online/offline events. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      {OFFLINE_NOTICE}
    </Alert>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 3 }}>
      <CircularProgress size={20} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <Typography role="status" sx={{ py: 3 }}>
      {children}
    </Typography>
  );
}

/** Error, denied and disabled states, discriminated by the registered code. */
export function FailureState({ error }: { error: unknown }) {
  const kind = localePolicyErrorKind(error);
  if (kind === 'disabled') {
    return (
      <Alert severity="info" role="alert">
        This setting is not available for your school yet.
      </Alert>
    );
  }
  if (kind === 'denied') {
    return (
      <Alert severity="warning" role="alert">
        You do not have permission to view or change this setting for this school.
      </Alert>
    );
  }
  const requestId = localePolicyRequestId(error);
  return (
    <Alert severity="error" role="alert">
      Something went wrong. Try again.{requestId ? ` Reference: ${requestId}` : ''}
    </Alert>
  );
}
