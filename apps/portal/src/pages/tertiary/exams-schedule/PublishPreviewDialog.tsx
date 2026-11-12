/**
 * Atomic publish preview (US-87.6). The selected slots become one immutable
 * schedule version or nothing does. Notification delivery is tracked
 * separately after commit and never republishes the schedule.
 */
import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import {
  MAX_SLOTS_PER_VERSION,
  publishScheduleVersion,
  toScheduleApiError,
  type TimetableSlotRow,
} from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel, StaleReferenceHint } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';
import { formatSlotInterval } from './timetable-format';

interface Props {
  open: boolean;
  slots: TimetableSlotRow[];
  timetableKey: readonly unknown[];
  onClose: () => void;
  onPublished: () => void;
}

export function PublishPreviewDialog({ open, slots, timetableKey, onClose, onPublished }: Props) {
  const online = useOnline();
  const publish = useIntentMutation(
    (ids: string[], intentId: string) => publishScheduleVersion(ids, intentId),
    [timetableKey as unknown[]],
  );
  const { startNewIntent } = publish;

  // Opening the preview starts one new publish action (one intent id).
  useEffect(() => {
    if (open) startNewIntent();
  }, [open, startNewIntent]);

  const tooMany = slots.length > MAX_SLOTS_PER_VERSION;
  const conflict = publish.error && toScheduleApiError(publish.error).kind === 'conflict';
  const done = publish.data;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="publish-preview-title">
      <DialogTitle id="publish-preview-title">Publish schedule version</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          <AlertTitle>Nothing is visible until publish succeeds</AlertTitle>
          These {slots.length} slot{slots.length === 1 ? '' : 's'} are published
          together as one version. If any slot fails revalidation, none of them
          is published and no notification is created.
        </Alert>
        {tooMany ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            One version can hold at most {MAX_SLOTS_PER_VERSION} slots. Reduce the selection.
          </Alert>
        ) : null}
        <List dense aria-label="Slots in this version">
          {slots.map((s) => (
            <ListItem key={s.id}>
              <ListItemText primary={formatSlotInterval(s)} secondary={`Mode: ${s.exam_mode}`} />
            </ListItem>
          ))}
        </List>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          After the version commits, notifications are delivered separately.
          A delivery delay or failure does not undo or repeat the publication.
        </Typography>
        {done ? (
          <Alert severity="success" sx={{ mt: 2 }} role="status">
            <AlertTitle>Published as version {done.schedule_version}</AlertTitle>
            {done.slot_count} slot{done.slot_count === 1 ? '' : 's'} published.
            {done.replayed ? ' This request was already applied; nothing was published twice.' : ''}
          </Alert>
        ) : null}
        {publish.error ? (
          <ErrorPanel error={publish.error} context="publication" />
        ) : null}
        {conflict ? <StaleReferenceHint /> : null}
        {!online ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Publishing needs a connection.
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        {done ? (
          <Button
            onClick={() => {
              onPublished();
              onClose();
            }}
          >
            Close
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="contained"
              disabled={!online || tooMany || slots.length === 0 || publish.isPending || Boolean(conflict)}
              onClick={() => publish.mutate(slots.map((s) => s.id))}
            >
              {publish.isPending ? 'Publishing...' : publish.error && !conflict ? 'Retry publish' : 'Publish version'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
