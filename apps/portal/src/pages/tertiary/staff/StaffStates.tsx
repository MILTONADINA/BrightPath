/**
 * Shared state components for the feature 88 staff screens: offline notice,
 * typed error with correlation id, non-disclosing denied state, an aria-live
 * result region and a skeleton.
 */
import { Alert, AlertTitle, Box, Skeleton, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { StaffApiError } from '@/lib/api/tertiary-staff';
import { refusalText } from './staff-refusals';

/** Online-only notice: drafts and publications live on the server. */
export function NeedsConnectionNotice({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" data-testid="needs-connection">
      <AlertTitle>Needs a connection</AlertTitle>
      This screen works online only. Nothing is saved or queued while you are offline.
    </Alert>
  );
}

/** Non-disclosing denied state: says nothing about whether a record exists. */
export function DeniedState({ title = 'Not available' }: { title?: string }) {
  return (
    <Box role="alert" data-testid="denied-state" sx={{ py: 6, textAlign: 'center' }}>
      <Typography variant="h6" component="h2" gutterBottom>
        {title}
      </Typography>
      <Typography color="text.secondary">
        You do not have access to this page for your current school. Ask an administrator if you
        think this is wrong.
      </Typography>
    </Box>
  );
}

/** Typed refusal or failure with its code and the correlation id for support. */
export function StaffErrorAlert({ error }: { error: StaffApiError | null }) {
  if (!error) return null;
  const severity = error.kind === 'conflict' || error.kind === 'rate_limited' ? 'warning' : 'error';
  return (
    <Alert severity={severity} data-testid="staff-error">
      <AlertTitle>Not saved</AlertTitle>
      <Typography variant="body2">{refusalText(error)}</Typography>
      <Typography variant="caption" component="p" sx={{ mt: 1 }}>
        Code: {error.code}
        {error.correlationId ? ` · Reference: ${error.correlationId}` : ''}
      </Typography>
    </Alert>
  );
}

/** Polite live region so screen readers announce results without focus moves. */
export function LiveResult({ children }: { children: ReactNode }) {
  return (
    <Box aria-live="polite" aria-atomic="true" data-testid="live-result">
      {children}
    </Box>
  );
}

export function FormSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Stack spacing={1.5} aria-busy="true" aria-label="Loading" data-testid="form-skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={48} />
      ))}
    </Stack>
  );
}

/** Section wrapper with a real heading for keyboard/screen-reader navigation. */
export function StaffSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Box
      component="section"
      aria-labelledby={`${id}-title`}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: { xs: 2, md: 3 } }}
    >
      <Typography id={`${id}-title`} variant="h6" component="h2" gutterBottom>
        {title}
      </Typography>
      {description ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {description}
        </Typography>
      ) : null}
      {children}
    </Box>
  );
}
