/**
 * Withdraw confirmation (FR-006). States the effect before anything is sent:
 * queued messages for this purpose on this channel are dropped at send time,
 * while event and alumni history is kept and other purposes are unchanged.
 */

import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import type {
  AlumniCommunicationChannel,
  AlumniCommunicationPurpose,
} from '@/lib/api/alumni-consents';
import { PURPOSE_LABELS, WITHDRAW_KEEPS_HISTORY, withdrawDialogText } from './preferences-copy';

const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export function WithdrawConsentDialog({
  open,
  purpose,
  channel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  purpose: AlumniCommunicationPurpose;
  channel: AlumniCommunicationChannel;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = `withdraw-${purpose}-title`;
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>Stop {PURPOSE_LABELS[purpose]}?</DialogTitle>
      <DialogContent>
        <DialogContentText data-testid={`withdraw-${purpose}-effect`}>
          {withdrawDialogText(purpose, channel)}
        </DialogContentText>
        <DialogContentText sx={{ mt: 1 }} data-testid={`withdraw-${purpose}-keeps`}>
          {WITHDRAW_KEEPS_HISTORY}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} sx={TARGET_SX}>
          Keep it
        </Button>
        <Button onClick={onConfirm} color="error" variant="contained" sx={TARGET_SX}>
          Stop these messages
        </Button>
      </DialogActions>
    </Dialog>
  );
}
