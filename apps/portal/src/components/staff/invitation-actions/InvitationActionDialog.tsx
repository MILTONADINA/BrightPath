import { useId } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Box from '@mui/material/Box';
import {
  INVITATION_REASON_CLASSES,
  type InvitationReasonClass,
} from '@/lib/api/invitation-revoke';
import {
  INVITATION_ACTION_COPY,
  INVITATION_REASON_LABELS,
  type InvitationActionMode,
} from './invitation-actions-model';

export interface InvitationActionDialogProps {
  open: boolean;
  mode: InvitationActionMode;
  reason: InvitationReasonClass | '';
  onReasonChange: (reason: InvitationReasonClass) => void;
  pending: boolean;
  /** User-facing message plus the stable code, when the server refused. */
  error: { message: string; code: string | null } | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Confirm dialog for Revoke / Re-issue (feature 96 Screen Requirements):
 * states that the emailed link stops working immediately, requires a reason
 * class (never free text, FR-010) and shows error text with the stable code.
 */
export function InvitationActionDialog({
  open,
  mode,
  reason,
  onReasonChange,
  pending,
  error,
  onConfirm,
  onClose,
}: InvitationActionDialogProps) {
  const copy = INVITATION_ACTION_COPY[mode];
  const titleId = useId();
  const bodyId = useId();
  const reasonLabelId = useId();

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>{copy.title}</DialogTitle>
      <DialogContent>
        <DialogContentText id={bodyId} sx={{ mb: 2 }}>
          {copy.body}
        </DialogContentText>
        <FormControl fullWidth required size="small">
          <InputLabel id={reasonLabelId}>{INVITATION_ACTION_COPY.reasonLabel}</InputLabel>
          <Select
            labelId={reasonLabelId}
            label={INVITATION_ACTION_COPY.reasonLabel}
            value={reason}
            disabled={pending}
            onChange={(event) => onReasonChange(event.target.value as InvitationReasonClass)}
          >
            {INVITATION_REASON_CLASSES.map((value) => (
              <MenuItem key={value} value={value}>
                {INVITATION_REASON_LABELS[value]}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {error ? (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {error.message}
            {error.code ? (
              <Box component="span" sx={{ display: 'block', fontFamily: 'monospace', mt: 0.5 }}>
                Code: {error.code}
              </Box>
            ) : null}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          {INVITATION_ACTION_COPY.cancel}
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={onConfirm}
          disabled={pending || reason === ''}
        >
          {copy.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
