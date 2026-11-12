/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) — one titled panel of the staff
 * consent record with its own distinct loading, denied, unavailable and error
 * states (Screen Requirements: States). A panel the viewer may not read says
 * "You do not have access to this field" and shows nothing else, so a denial
 * and a non-existent record look identical.
 */
import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { classifyAlumniConsentError } from '@/lib/api/alumni-consent';
import { DENIED_COPY, ERROR_COPY, UNAVAILABLE_COPY } from './alumni-consent-view-model';

/** UX_SPEC section 7: 48 x 48 CSS px minimum targets. */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

interface Props<T> {
  id: string;
  title: string;
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

export function AlumniConsentSection<T>({ id, title, query, children }: Props<T>) {
  const headingId = `${id}-heading`;
  let body: ReactNode;
  // A read that never starts (no tenant context) is a denial, not a spinner.
  const neverStarted = query.isPending && query.fetchStatus === 'idle';
  if (query.isError || neverStarted) {
    const failure = neverStarted ? 'denied' : classifyAlumniConsentError(query.error);
    if (failure === 'denied') {
      body = (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <LockOutlinedIcon aria-hidden="true" fontSize="small" />
          <Typography variant="body2">{DENIED_COPY}</Typography>
        </Box>
      );
    } else if (failure === 'unavailable') {
      body = (
        <Alert severity="info" role="status">
          {UNAVAILABLE_COPY}
        </Alert>
      );
    } else {
      body = (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void query.refetch()} sx={TARGET_SX}>
              Retry
            </Button>
          }
        >
          {ERROR_COPY}
        </Alert>
      );
    }
  } else if (query.isSuccess) {
    body = children(query.data);
  } else {
    body = (
      <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <CircularProgress size={20} aria-hidden="true" />
        <Typography variant="body2">Loading {title.toLowerCase()}…</Typography>
      </Box>
    );
  }
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby={headingId}
      sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Typography id={headingId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {body}
    </Paper>
  );
}
