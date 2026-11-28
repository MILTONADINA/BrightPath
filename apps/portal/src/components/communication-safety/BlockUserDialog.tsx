/**
 * features/feature-09 US-09.1 (FR-001). Block one other participant. The
 * destructive action restates its effect before confirming. On success the
 * thread shows the blocked state.
 */

import { useId } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Alert from '@mui/material/Alert';
import { useMutation } from '@tanstack/react-query';
import { blockUser, errorCode, type UserBlock } from '@/lib/api/comm-safety';
import { useIntent, useOnline } from './hooks';
import { MutationError, OFFLINE_MESSAGE } from './SafetyStates';
import { TOUCH_TARGET } from './SafetyStates.helpers';
import { RENEW_INTENT_CODES } from './errorMessages';

export interface BlockUserDialogProps {
  open: boolean;
  onClose: () => void;
  blockeeId: string;
  onBlocked: (block: UserBlock) => void;
}

export function BlockUserDialog({ open, onClose, blockeeId, onBlocked }: BlockUserDialogProps) {
  const titleId = useId();
  const online = useOnline();
  const { intentId, renew } = useIntent();
  const mutation = useMutation({
    mutationFn: () => blockUser({ intent_id: intentId, blockee_id: blockeeId }),
    onSuccess: (block) => {
      renew();
      onBlocked(block);
      onClose();
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) renew();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <DialogTitle id={titleId}>Block this person?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          You will no longer be able to message each other in BrightPath. Messages already
          sent stay in the conversation history. Some school notices may still reach you.
        </DialogContentText>
        {!online && (
          <Alert severity="info" role="status" sx={{ mt: 2 }}>
            {OFFLINE_MESSAGE}
          </Alert>
        )}
        <MutationError error={mutation.error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={TOUCH_TARGET}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={() => mutation.mutate()}
          disabled={!online || mutation.isPending}
          sx={TOUCH_TARGET}
        >
          {mutation.isPending ? 'Blocking…' : 'Block'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
