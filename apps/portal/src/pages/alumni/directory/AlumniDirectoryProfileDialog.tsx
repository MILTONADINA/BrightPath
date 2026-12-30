// Feature 45 direct lookup (FR-001, FR-003). Every open is a fresh server read
// (GET /alumni/directory/{profileId}) so a withdrawn grant applies at once.
// Hidden, unpublished, out-of-scope and absent profiles all answer the same
// ALUMNI.DIRECTORY.NOT_FOUND and render the same single message.

import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { lookupDirectoryProfile, type AlumniDirectoryEntry } from '@/lib/api/alumni-directory';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyDirectoryError, isDirectoryAbort, type DirectoryError } from './directory-errors';
import {
  DirectoryErrorNotice,
  DirectoryNotice,
  DirectoryPrivacyNote,
} from './directory-ui';
import { DIRECTORY_TARGET_SX, DIRECTORY_TEXT, entryTitle, visibleFieldRows } from './directory-ui.helpers';

type LookupState =
  | { status: 'loading' }
  | { status: 'ready'; entry: AlumniDirectoryEntry }
  | { status: 'error'; error: DirectoryError };

export interface AlumniDirectoryProfileDialogProps {
  profileId: string | null;
  onClose: () => void;
  /** Called when the server denies directory access outright. */
  onDenied: () => void;
}

export function AlumniDirectoryProfileDialog({ profileId, onClose, onDenied }: AlumniDirectoryProfileDialogProps) {
  const online = useOnlineStatus();
  const [state, setState] = useState<LookupState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!profileId || !online) return undefined;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    lookupDirectoryProfile(profileId, 'DIRECTORY', ctrl.signal)
      .then((entry) => setState({ status: 'ready', entry }))
      .catch((e: unknown) => {
        if (isDirectoryAbort(e)) return;
        const error = classifyDirectoryError(e);
        if (error.kind === 'denied') onDenied();
        setState({ status: 'error', error });
      });
    return () => ctrl.abort();
  }, [profileId, online, attempt, onDenied]);

  // Nothing from a previous profile survives closing the dialog.
  useEffect(() => {
    if (!profileId) setState({ status: 'loading' });
  }, [profileId]);

  const title = state.status === 'ready' ? entryTitle(state.entry) : 'Alumni profile';

  return (
    <Dialog open={profileId !== null} onClose={onClose} aria-labelledby="directory-profile-title" fullWidth maxWidth="sm">
      <DialogTitle id="directory-profile-title" sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        {!online ? (
          <DirectoryNotice testId="directory-profile-offline" severity="info" text={DIRECTORY_TEXT.offline} />
        ) : state.status === 'loading' ? (
          <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
            <CircularProgress size={24} aria-hidden />
            <Typography variant="body2">Loading profile</Typography>
          </Box>
        ) : state.status === 'error' ? (
          state.error.kind === 'not-found' || state.error.kind === 'denied' ? (
            <DirectoryNotice
              testId="directory-profile-unavailable"
              severity="info"
              text={
                state.error.kind === 'denied' ? DIRECTORY_TEXT.denied : 'This profile is not available to you.'
              }
            />
          ) : (
            <DirectoryErrorNotice error={state.error} onRetry={() => setAttempt((n) => n + 1)} />
          )
        ) : (
          <Box component="dl" data-testid="directory-profile-fields" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 1 }}>
            {visibleFieldRows(state.entry).map((row) => (
              <Box key={row.key} sx={{ display: 'contents' }}>
                <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
                  {row.label}
                </Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                  {row.text}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
        <Box sx={{ mt: 2 }}>
          <DirectoryPrivacyNote />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={DIRECTORY_TARGET_SX}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
