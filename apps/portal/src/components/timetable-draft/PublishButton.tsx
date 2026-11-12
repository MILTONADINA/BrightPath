/**
 * Publish action (FR-009, FR-011, FR-012). Disabled with a visible written reason
 * until validation passes; publishing asks for a deliberate confirmation that states
 * its consequence. While the outcome of a publish is unknown, the action becomes
 * "Retry publish", which replays the same intent, so it can never publish twice.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import PublishIcon from '@mui/icons-material/Publish';
import type { PublishReadiness } from './publish-readiness';

export interface PublishButtonProps {
  readiness: PublishReadiness;
  pending: boolean;
  /** A previous attempt ended without a confirmed outcome. */
  retryPending: boolean;
  periodLabel?: string | null;
  onPublish: () => void;
}

export function PublishButton({ readiness, pending, retryPending, periodLabel, onPublish }: PublishButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const reasonId = 'timetable-draft-publish-reason';
  const disabled = pending || (!readiness.ready && !retryPending);

  const start = () => {
    if (retryPending) {
      onPublish();
      return;
    }
    setConfirming(true);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, alignItems: 'flex-start' }}>
      <Button
        variant="contained"
        color="primary"
        startIcon={pending ? <CircularProgress size={16} aria-hidden /> : <PublishIcon aria-hidden />}
        disabled={disabled}
        onClick={start}
        aria-describedby={!readiness.ready && !retryPending ? reasonId : undefined}
        sx={{ minHeight: 40 }}
      >
        {pending ? 'Publishing…' : retryPending ? 'Retry publish' : 'Publish timetable'}
      </Button>
      {!readiness.ready && !retryPending && (
        <Typography id={reasonId} variant="body2" color="text.secondary" data-testid="publish-disabled-reason">
          {readiness.reason}
        </Typography>
      )}
      {retryPending && !pending && (
        <Typography variant="body2" color="text.secondary">
          The last publish attempt was not confirmed. Retrying reuses the same request, so the timetable cannot be published twice.
        </Typography>
      )}

      <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="timetable-publish-confirm-title">
        <DialogTitle id="timetable-publish-confirm-title">Publish this timetable?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`Publishing makes this validated draft the current timetable${periodLabel ? ` for ${periodLabel}` : ''}. Students and staff will see it, and the timetable they see now will be replaced (it is kept as a superseded version). The server checks the draft again and books its rooms, teachers and classes; if anything clashes, nothing is published.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              setConfirming(false);
              onPublish();
            }}
          >
            Publish
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default PublishButton;
