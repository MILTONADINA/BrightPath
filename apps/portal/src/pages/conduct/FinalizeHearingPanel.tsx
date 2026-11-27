/**
 * FR-010 / US-60.4: the "Finalize" control. It stays disabled, with the reason
 * shown as text, until accessible notice, a meaningful response opportunity
 * and an authorised advocate are recorded (or an approved exception is), any
 * required accommodation is provided and every allegation is decided. The
 * backend gate is still authoritative: its refusal code is shown if it says no.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { finalizeConductHearing } from '@/lib/api/disciplinary/conduct';
import { COPY } from './conduct-copy';
import { classifyConductError } from './conduct-error';
import type { FairProcessReadiness } from './fair-process';

function failureText(error: unknown): string {
  const info = classifyConductError(error);
  if (info.kind === 'denied') return COPY.denied;
  if (info.kind === 'offline') return COPY.offline;
  if (info.kind === 'disabled') return COPY.disabled;
  if (info.code === 'CONFLICT' || info.code === 'HEARING_ALREADY_FINAL') return COPY.finalizeFinal;
  return info.gateText ?? COPY.error;
}

export function FinalizeHearingPanel({
  hearingId,
  readiness,
  isOnline,
}: {
  hearingId: string;
  readiness: FairProcessReadiness;
  isOnline: boolean;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [intentId, setIntentId] = useState('');
  const [decision, setDecision] = useState('');
  const [notes, setNotes] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      finalizeConductHearing(hearingId, {
        intent_id: intentId,
        decision: decision.trim(),
        notes: notes.trim(),
      }),
    onSettled: () => {
      // Void, never awaited: the hearing write is already confirmed and must
      // not be held pending on the cache refetch (INV-TRUTH-027).
      void queryClient.invalidateQueries({ queryKey: ['conduct', 'fair-process', hearingId] });
    },
    onSuccess: () => setOpen(false),
  });

  const canFinalize = readiness.ready && isOnline;
  const reason = isOnline ? readiness.reason : COPY.offline;
  const formIncomplete = decision.trim() === '' || notes.trim() === '' || decision.trim().length > 50;

  const openDialog = () => {
    // One intent per finalize attempt; retries inside the dialog reuse it.
    setIntentId(crypto.randomUUID());
    setDecision('');
    setNotes('');
    mutation.reset();
    setOpen(true);
  };

  return (
    <Box component="section" aria-labelledby="finalize-title" sx={{ display: 'grid', gap: 1 }}>
      <Typography component="h2" id="finalize-title" variant="h6">Finalize</Typography>
      <Typography id="finalize-reason" role="status" aria-live="polite" data-testid="finalize-reason">
        {reason}
      </Typography>
      <Box>
        <Button
          variant="contained"
          onClick={openDialog}
          disabled={!canFinalize}
          aria-describedby="finalize-reason"
          sx={{ minHeight: 44 }}
        >
          {COPY.finalize}
        </Button>
      </Box>
      {mutation.isSuccess && <Alert severity="success" role="status">{COPY.finalized}</Alert>}

      <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby="finalize-dialog-title" fullWidth maxWidth="sm">
        <DialogTitle id="finalize-dialog-title">Finalize this hearing</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2">
              Finalizing records the hearing decision. It cannot be changed afterwards except by a
              separate correction or appeal. It does not carry out any outcome.
            </Typography>
            <TextField
              required
              label="Hearing decision (short)"
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              helperText={`${decision.trim().length}/50 characters`}
              error={decision.trim().length > 50}
            />
            <TextField
              required
              multiline
              minRows={3}
              label="Reasons"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 5000 } }}
            />
            {mutation.isError && (
              <Alert severity="warning" role="alert">{failureText(mutation.error)}</Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!canFinalize || formIncomplete || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Finalizing' : COPY.finalize}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
