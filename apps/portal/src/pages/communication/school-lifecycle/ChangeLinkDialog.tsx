/** Says what dispute, narrow or revoke changes, and takes the reason the record keeps. */
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';
import type { RecipientLink, RecipientLinkAction } from '@/lib/api/communication/recipient-links';

const WHAT: Record<RecipientLinkAction, { title: string; text: string }> = {
  dispute: {
    title: 'Dispute this link?',
    text: 'Nothing more is sent through this link while it is disputed. It cannot be reopened here.',
  },
  narrow: {
    title: 'Narrow this link?',
    text: 'The link ends earlier, on the date you give. Nothing is sent through it after that.',
  },
  revoke: {
    title: 'Revoke this link?',
    text: 'The link ends now and cannot be changed again.',
  },
};

interface Props {
  link: RecipientLink;
  action: RecipientLinkAction;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (reason: string, effectiveTo?: string) => void;
}

export function ChangeLinkDialog({ link, action, busy, onCancel, onConfirm }: Props) {
  const [reason, setReason] = useState('');
  const [end, setEnd] = useState('');
  const ready = Boolean(reason.trim() && (action !== 'narrow' || end));

  return (
    <Dialog open onClose={() => !busy && onCancel()} aria-labelledby="change-link-title" fullWidth>
      <DialogTitle id="change-link-title">{WHAT[action].title}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {link.guardian_name}, for {link.learner_name}. {WHAT[action].text}
        </DialogContentText>
        {action === 'narrow' && (
          <TextField
            fullWidth
            required
            margin="dense"
            type="datetime-local"
            label="New end"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )}
        <TextField
          autoFocus
          fullWidth
          required
          multiline
          margin="dense"
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          sx={{ minHeight: 48 }}
          variant="contained"
          disabled={busy || !ready}
          onClick={() => onConfirm(reason.trim(), end ? new Date(end).toISOString() : undefined)}
        >
          Confirm
        </Button>
      </DialogActions>
    </Dialog>
  );
}
