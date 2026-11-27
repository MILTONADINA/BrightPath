/**
 * Confirm "stop remaining learners": states the consequence before confirm.
 * Committed items are never rolled back (FR-002). MUI Dialog returns focus to
 * the button that opened it.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import type { RosterBatchT } from './roster-batch.strings';

interface Props {
  open: boolean;
  t: RosterBatchT;
  onClose: () => void;
  onConfirm: () => void;
}

export function RosterBatchCancelDialog({ open, t, onClose, onConfirm }: Props) {
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="roster-cancel-title" aria-describedby="roster-cancel-body">
      <DialogTitle id="roster-cancel-title">{t('cancelConfirmTitle')}</DialogTitle>
      <DialogContent>
        <DialogContentText id="roster-cancel-body">{t('cancelConfirmBody')}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} autoFocus sx={{ minBlockSize: 48 }}>
          {t('keepGoing')}
        </Button>
        <Button color="warning" variant="contained" onClick={onConfirm} sx={{ minBlockSize: 48 }}>
          {t('cancelConfirm')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
