/**
 * Shared screen states for the activity panels (feature 03, Screen
 * Requirements): loading skeleton, empty, error with retry, denied, online-only
 * notice, the "Not published" chip, and the single-flight intent hook
 * (INV-CONC-010) every mutation control uses.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ display: 'grid', gap: 1 }}>
      <Skeleton variant="rectangular" height={36} />
      <Skeleton variant="rectangular" height={36} />
      <Skeleton variant="rectangular" height={36} />
    </Box>
  );
}

export function PanelEmpty({ children }: { children: ReactNode }) {
  return (
    <Typography sx={{ p: 3, textAlign: 'center' }} color="text.secondary">
      {children}
    </Typography>
  );
}

export function PanelError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

export function PanelDenied({ what }: { what: string }) {
  return (
    <Alert severity="warning" role="alert">
      You do not have access to {what} in this school. Ask an administrator if you need it.
    </Alert>
  );
}

export function OnlineOnlyNotice() {
  return (
    <Alert severity="info" variant="outlined">
      Online only: changes here are sent straight to the school server and nothing is saved on this
      device. If the connection drops, your change is not confirmed until you retry.
    </Alert>
  );
}

/** Status chip with text, never colour alone (WCAG 2.2 AA 1.4.1). */
export function NotPublishedChip() {
  return <Chip size="small" variant="outlined" label="Not published" />;
}

export function StateChip({ label }: { label: string }) {
  return <Chip size="small" variant="outlined" label={label} />;
}
