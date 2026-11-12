/**
 * Placement conflict dialog (FR-002): a conflicting placement is refused and
 * the user chooses another bed. No focus trap beyond MUI's modal handling;
 * the action is a plain button reachable by keyboard.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { msg } from './custody-messages';

export function PlacementConflictDialog({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={message !== null}
      onClose={onClose}
      aria-labelledby="placement-conflict-title"
      aria-describedby="placement-conflict-body"
    >
      <DialogTitle id="placement-conflict-title">{msg('placement.conflictTitle')}</DialogTitle>
      <DialogContent>
        <DialogContentText id="placement-conflict-body">{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained" autoFocus sx={{ minHeight: 48 }}>
          {msg('placement.conflictAction')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
