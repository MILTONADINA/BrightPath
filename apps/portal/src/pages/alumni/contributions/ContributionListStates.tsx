/**
 * Distinct list states for the contribution table (feature 44 Screen
 * Requirements): loading skeleton, empty with a truthful cause, error (never
 * shown as empty), denied (no actions), offline ("connection needed", nothing
 * saved locally) and stale (last confirmed time).
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { CONNECTION_NEEDED } from './contribution-labels';
import { TARGET_SX } from './ContributionDialogShell.helpers';

export function ContributionListLoading() {
  return (
    <Stack spacing={1} aria-busy="true" aria-label="Loading contributions" data-testid="contribution-loading">
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} variant="rectangular" height={56} />
      ))}
    </Stack>
  );
}

function StateBlock({ icon, title, children, testId }: { icon: ReactNode; title: string; children?: ReactNode; testId: string }) {
  return (
    <Box sx={{ textAlign: 'center', py: 5, px: 2 }} data-testid={testId}>
      <Box aria-hidden sx={{ color: 'text.secondary', mb: 1 }}>{icon}</Box>
      <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

export function ContributionListEmpty({ cause }: { cause: string }) {
  return (
    <StateBlock icon={<InboxOutlinedIcon />} title="Nothing to show" testId="contribution-empty">
      <Typography variant="body2" color="text.secondary">{cause}</Typography>
    </StateBlock>
  );
}

/** FR-006: provider degradation is not a generic failure and not an empty list. */
export function ContributionListDegraded() {
  return (
    <StateBlock icon={<CloudOffIcon />} title="Contributions are temporarily unavailable" testId="contribution-degraded">
      <Typography variant="body2" color="text.secondary" role="status">
        The service is degraded. Wait and try again. Nothing was recorded and this is not an empty list.
      </Typography>
    </StateBlock>
  );
}

export function ContributionListError({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock icon={<ErrorOutlineIcon />} title="Contributions could not be loaded" testId="contribution-error">
      <Typography variant="body2" color="text.secondary" role="alert">
        This is a loading failure, not an empty list. Nothing is shown until the server answers.
      </Typography>
      <Button onClick={onRetry} variant="outlined" sx={{ ...TARGET_SX, mt: 2 }}>
        Retry
      </Button>
    </StateBlock>
  );
}

export function ContributionListDenied() {
  return (
    <StateBlock icon={<LockOutlinedIcon />} title="No access to alumni contributions" testId="contribution-denied">
      <Typography variant="body2" color="text.secondary">
        Your role does not include alumni contribution records. Ask a school administrator if you need access.
      </Typography>
    </StateBlock>
  );
}

export function ContributionListOffline() {
  return (
    <StateBlock icon={<CloudOffIcon />} title="Connection needed" testId="contribution-offline-list">
      <Typography variant="body2" color="text.secondary">{CONNECTION_NEEDED}</Typography>
    </StateBlock>
  );
}

export function ContributionStaleNotice({ confirmedAt, online }: { confirmedAt: number; online: boolean }) {
  const when = confirmedAt > 0 ? new Date(confirmedAt).toLocaleString() : 'an unknown time';
  return (
    <Alert severity="warning" role="status" data-testid="contribution-stale">
      Showing records last confirmed at {when}.{' '}
      {online ? 'The latest refresh failed; they may be out of date.' : CONNECTION_NEEDED}
    </Alert>
  );
}
