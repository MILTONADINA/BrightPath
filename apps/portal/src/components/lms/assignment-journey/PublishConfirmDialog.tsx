/**
 * US-64.1 publish confirmation. The audience is derived by the server from the class
 * roster; the client never sends recipients. The audience count shown is the count the
 * server returns for the committed publication. A duplicate publish (same intent replayed)
 * shows the existing publication rather than an error.
 */
import { useEffect, useRef } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GroupsIcon from '@mui/icons-material/Groups';
import EventIcon from '@mui/icons-material/Event';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyJourneyError,
  type JourneyPublication,
  useJourneyIntent,
  usePublishAssignmentVersion,
} from '@/hooks/queries/useLmsAssignmentJourney';
import { formatSchoolLocal } from './journeyLabels';
import { JourneyErrorNotice, JourneyOfflineNotice } from './JourneyStateNotice';

export interface PublishTarget {
  id: string;
  title: string;
  className?: string | null;
  dueAt?: string | null;
  /** Latest published version the caller has seen (0 when never published). */
  knownVersion: number;
}

interface PublishConfirmDialogProps {
  open: boolean;
  target: PublishTarget | null;
  timeZone?: string;
  onClose: () => void;
  onPublished: (assignmentId: string, publication: JourneyPublication) => void;
}

export function PublishConfirmDialog({ open, target, timeZone, onClose, onPublished }: PublishConfirmDialogProps) {
  const online = useOnlineStatus();
  const intentFor = useJourneyIntent();
  const publish = usePublishAssignmentVersion(target?.id ?? '');
  const resultRef = useRef<HTMLDivElement>(null);
  const { reset } = publish;

  useEffect(() => { if (!open) reset(); }, [open, reset]);
  useEffect(() => { if (publish.data || publish.error) resultRef.current?.focus(); }, [publish.data, publish.error]);

  if (!target) return null;
  const outcome = publish.data;
  const errorKind = publish.error ? classifyJourneyError(publish.error) : null;

  const confirm = () => {
    // One intent per (assignment, seen version): a retry after a lost response replays.
    const intent_id = intentFor(`publish:${target.id}:${target.knownVersion}`);
    publish.mutate(
      { intent_id, version: target.knownVersion },
      { onSuccess: (result) => onPublished(target.id, result.body) },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="publish-dialog-title" fullWidth maxWidth="sm">
      <DialogTitle id="publish-dialog-title">Publish “{target.title}”</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <EventIcon aria-hidden fontSize="small" />
            <Typography variant="body2">
              Due (school time): <strong>{formatSchoolLocal(target.dueAt, timeZone)}</strong>
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <GroupsIcon aria-hidden fontSize="small" />
            <Typography variant="body2">
              {outcome
                ? <>Audience: <strong>{outcome.body.audienceCount}</strong> learner{outcome.body.audienceCount === 1 ? '' : 's'} (counted by the server)</>
                : <>Audience: learners enrolled in {target.className || 'this class'}, counted by the server when you publish. You do not choose recipients.</>}
            </Typography>
          </Stack>
          {!outcome && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Publishing creates version {target.knownVersion + 1}. Learners see exactly this version. A notification
              that fails later never un-publishes it.
            </Typography>
          )}
          {!online && !outcome && <JourneyOfflineNotice />}
          <div ref={resultRef} tabIndex={-1} aria-live="polite">
            {outcome && (
              <Alert severity={outcome.replayed ? 'info' : 'success'}>
                <AlertTitle>{outcome.replayed ? 'Already published' : 'Published'}</AlertTitle>
                {outcome.replayed
                  ? `This publish was already recorded. Showing the existing publication: version ${outcome.body.version}.`
                  : `Version ${outcome.body.version} is published.`}
              </Alert>
            )}
            {errorKind === 'staleVersion' && (
              <Alert severity="info">
                <AlertTitle>A newer version already exists</AlertTitle>
                Someone published this assignment after you opened it. Reload the list to see the existing publication.
              </Alert>
            )}
            {errorKind === 'audienceEmpty' && (
              <Alert severity="warning">
                <AlertTitle>No learners to publish to</AlertTitle>
                The class has no enrolled learners. Nothing was published.
              </Alert>
            )}
            {publish.error && errorKind !== 'staleVersion' && errorKind !== 'audienceEmpty' && (
              <JourneyErrorNotice error={publish.error} onRetry={confirm} fallbackTitle="Could not publish" />
            )}
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{outcome ? 'Close' : 'Cancel'}</Button>
        {!outcome && (
          <Button
            variant="contained"
            onClick={confirm}
            disabled={!online || publish.isPending || errorKind === 'staleVersion' || errorKind === 'audienceEmpty'}
            startIcon={publish.isPending ? <CircularProgress size={16} aria-hidden /> : undefined}
          >
            {publish.isPending ? 'Publishing…' : 'Publish'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
