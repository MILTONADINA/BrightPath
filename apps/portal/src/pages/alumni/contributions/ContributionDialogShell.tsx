/**
 * Shared dialog frame for contribution actions (feature 44). Focus is NOT
 * restored by MUI here: the page returns focus to the triggering row after
 * the exit transition (the row may have re-rendered after invalidation).
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { CONNECTION_NEEDED } from './contribution-labels';

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** Loading (skeleton) and load-failure states of the record a dialog acts on. */
export function ContributionDetailStatus({
  isLoading,
  isError,
  onRetry,
}: {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <Stack spacing={1} aria-busy="true" aria-label="Loading the contribution record">
        <Skeleton variant="text" width="60%" />
        <Skeleton variant="rectangular" height={48} />
      </Stack>
    );
  }
  if (isError) {
    return (
      <Alert
        severity="error"
        role="alert"
        action={
          <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>
            Retry
          </Button>
        }
      >
        The contribution record could not be loaded, so no action is offered.
      </Alert>
    );
  }
  return null;
}

export function ContributionDialogShell({
  open,
  title,
  titleId,
  onClose,
  onExited,
  online,
  children,
  primary,
}: {
  open: boolean;
  title: string;
  titleId: string;
  onClose: () => void;
  onExited?: () => void;
  online: boolean;
  children: ReactNode;
  /** The primary action; absent while indeterminate or after success. */
  primary?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      disableRestoreFocus
      slotProps={{ transition: { onExited } }}
    >
      <DialogTitle id={titleId} sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!online && (
            <Alert severity="info" role="status" data-testid="contribution-offline">
              {CONNECTION_NEEDED}
            </Alert>
          )}
          {children}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onClose} sx={TARGET_SX}>
          Close
        </Button>
        {primary}
      </DialogActions>
    </Dialog>
  );
}
