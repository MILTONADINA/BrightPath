import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { MARK_STATUSES, markLabel, sendCorrection, type MarkStatus, type SheetMark } from '@/lib/api/attendance-corrections';
import { readAttendanceRefusal } from '@/lib/api/attendance-refusal';
import { intentFor } from './correction-intent';
import { refusalText } from './correction-refusal';

interface Props {
  personKey: string;
  recordId: string;
  mark: SheetMark;
  secondPerson: boolean;
  onClose: (sent: 'recorded' | 'waiting' | null) => void;
}

export function CorrectMarkDialog({ personKey, recordId, mark, secondPerson, onClose }: Props) {
  const [status, setStatus] = useState<MarkStatus | ''>('');
  const [reason, setReason] = useState('');
  // The policy may start asking for a second person while the page is open.
  const [asked, setAsked] = useState(secondPerson);
  const send = useMutation({
    mutationFn: async () => {
      const content = {
        student_id: mark.student_id, base_version_no: mark.version_no, base_status: mark.status,
        status: status as MarkStatus, reason: reason.trim(),
      };
      const intent_id = intentFor([
        personKey, recordId, asked ? 'request' : 'direct',
        content.student_id, content.base_version_no, content.base_status, content.status, content.reason,
      ]);
      await sendCorrection(recordId, { intent_id, ...content }, asked);
    },
    onSuccess: () => onClose(asked ? 'waiting' : 'recorded'),
    onError: (error) => {
      if (readAttendanceRefusal(error)?.details?.second_person_required === true) setAsked(true);
    },
  });
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={() => onClose(null)}>
      <DialogTitle>Correct the mark of {mark.learner_name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography>Mark now: {markLabel(mark.status)} (version {mark.version_no})</Typography>
          {asked && <Alert severity="info">Your school asks for a second person. The mark changes only after approval.</Alert>}
          <TextField select label="Corrected mark" value={status} onChange={(e) => setStatus(e.target.value as MarkStatus)}>
            {MARK_STATUSES.filter((s) => s !== mark.status).map((s) => (
              <MenuItem key={s} value={s}>{markLabel(s)}</MenuItem>
            ))}
          </TextField>
          <TextField label="Reason" value={reason} multiline onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
          {send.isError && <Alert severity="error">{refusalText(send.error)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={() => onClose(null)}>Cancel</Button>
        <Button sx={{ minHeight: 48 }} variant="contained" disabled={!status || !reason.trim() || send.isPending} onClick={() => send.mutate()}>
          {asked ? 'Send for approval' : 'Record correction'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
