/**
 * Stale-version conflict dialog (US-03.3, feature 03 Failure Modes: "conflict
 * dialog with both versions"). The server answered 409
 * ACTIVITY.EVENT.STALE_BASE_VERSION and kept the prior version; this dialog
 * shows the user's unsent change next to the version now saved, and the user
 * re-bases deliberately or discards. Nothing is resent automatically.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { ActivityEventRow, ScheduleEventInput } from './activitiesApi';
import { formatSchoolTime } from './ActivityPanelStates.helpers';

export interface EventConflict {
  mine: Omit<ScheduleEventInput, 'intent_id'> & { base_version: number };
  saved: ActivityEventRow | null;
}

interface Props {
  conflict: EventConflict | null;
  onRebase: (saved: ActivityEventRow) => void;
  onDiscard: () => void;
}

export default function EventConflictDialog({ conflict, onRebase, onDiscard }: Props) {
  const open = conflict !== null;
  const saved = conflict?.saved ?? null;
  return (
    <Dialog open={open} onClose={onDiscard} aria-labelledby="event-conflict-title">
      <DialogTitle id="event-conflict-title">This event changed after you opened it</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Someone saved a newer version of this event. Your change was not saved and the saved
          version is unchanged. Compare both versions, then edit again from the saved version or
          discard your change.
        </DialogContentText>
        {conflict ? (
          <Table size="small" aria-label="Your change and the saved version">
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">Field</TableCell>
                <TableCell component="th" scope="col">
                  Your change (based on version {conflict.mine.base_version})
                </TableCell>
                <TableCell component="th" scope="col">
                  Saved version {saved ? saved.current_version : '(could not be read)'}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell component="th" scope="row">Starts</TableCell>
                <TableCell>{formatSchoolTime(conflict.mine.starts_at)}</TableCell>
                <TableCell>{formatSchoolTime(saved?.starts_at)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th" scope="row">Ends</TableCell>
                <TableCell>{formatSchoolTime(conflict.mine.ends_at)}</TableCell>
                <TableCell>{formatSchoolTime(saved?.ends_at)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th" scope="row">Location</TableCell>
                <TableCell>{conflict.mine.location || '-'}</TableCell>
                <TableCell>{saved?.location || '-'}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onDiscard}>Discard my change</Button>
        {saved ? (
          <Button variant="contained" onClick={() => onRebase(saved)}>
            Edit again from version {saved.current_version}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
