/**
 * Screen states shared by the feature 31 academic structure screens: offline
 * banner (nothing queued), loading, empty and the failure notice. The notice
 * names the failure class in its alert title, so the state never relies on
 * colour alone; draft errors are listed in words.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import type { AcademicFailure, CalendarDraftError } from '@/lib/api/academic-versions';
import { ACADEMIC_OFFLINE_NOTICE, describeDraftError } from './academic-version-helpers';

export function AcademicOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      {ACADEMIC_OFFLINE_NOTICE}
    </Alert>
  );
}

export function AcademicLoading({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 2 }}>
      <CircularProgress size={20} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function AcademicEmpty({ children }: { children: ReactNode }) {
  return (
    <Typography role="status" sx={{ py: 2 }}>
      {children}
    </Typography>
  );
}

const TITLE: Record<AcademicFailure['kind'], string> = {
  offline: 'Not confirmed yet',
  denied: 'Not permitted',
  disabled: 'Not enabled',
  not_found: 'Not found',
  conflict: 'Changed by someone else',
  refused: 'Not accepted',
  unavailable: 'Not available for this institution type',
  validation: 'Check the details',
  server: 'Could not complete',
};

export function DraftErrorList({ errors, label }: { errors: CalendarDraftError[]; label: string }) {
  if (errors.length === 0) return null;
  return (
    <Box component="ul" aria-label={label} sx={{ mt: 1, mb: 0 }}>
      {errors.map((e, i) => (
        <li key={`${e.code}-${e.term_no ?? 'all'}-${i}`}>{describeDraftError(e)}</li>
      ))}
    </Box>
  );
}

export function AcademicFailureNotice({ failure }: { failure: AcademicFailure }) {
  const severity =
    failure.kind === 'denied' || failure.kind === 'disabled' || failure.kind === 'unavailable'
      ? 'info'
      : failure.kind === 'conflict' || failure.kind === 'refused' || failure.kind === 'offline'
        ? 'warning'
        : 'error';
  return (
    <Alert severity={severity} role="alert" sx={{ my: 2 }}>
      <AlertTitle>{TITLE[failure.kind]}</AlertTitle>
      {failure.message}
      <DraftErrorList errors={failure.draftErrors} label="Draft errors" />
      {failure.requestId && (
        <Typography variant="body2" component="span" sx={{ display: 'block', mt: 0.5 }}>
          Request reference for support: <Box component="code">{failure.requestId}</Box>
        </Typography>
      )}
    </Alert>
  );
}
