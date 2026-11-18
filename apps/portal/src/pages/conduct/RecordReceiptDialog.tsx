/**
 * FR-006 / FR-010: records one hearing receipt (notice, accommodation, presence
 * or absence). One intent id is minted when the dialog opens and reused for
 * every retry, so a timed-out request replays to one receipt.
 */
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  recordHearingReceipt,
  type HearingPartyRole,
  type HearingReceiptKind,
  type RecordHearingReceiptInput,
} from '@/lib/api/disciplinary/conduct';
import { PARTY_RECEIPT_KINDS, buildReceiptInput } from './conduct-paths';
import { COPY, PARTY_ROLE_TEXT, RECEIPT_KIND_TEXT } from './conduct-copy';
import { classifyConductError } from './conduct-error';

export function RecordReceiptDialog({
  hearingId,
  open,
  initialKind,
  onClose,
  disabled,
}: {
  hearingId: string;
  open: boolean;
  initialKind: HearingReceiptKind;
  onClose: () => void;
  disabled: boolean;
}) {
  const queryClient = useQueryClient();
  const [intentId, setIntentId] = useState('');
  const [kind, setKind] = useState<HearingReceiptKind>(initialKind);
  const [party, setParty] = useState<HearingPartyRole | ''>('');
  const [accessible, setAccessible] = useState(false);
  const [deliveredOn, setDeliveredOn] = useState('');

  useEffect(() => {
    if (open) {
      setIntentId(crypto.randomUUID());
      setKind(initialKind);
      setParty('');
      setAccessible(false);
      setDeliveredOn('');
    }
  }, [open, initialKind]);

  const mutation = useMutation({
    mutationFn: (input: RecordHearingReceiptInput) => recordHearingReceipt(hearingId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['conduct', 'fair-process', hearingId] });
      onClose();
    },
  });

  const needsParty = PARTY_RECEIPT_KINDS.includes(kind);
  const isNotice = kind === 'notice_delivered';
  const incomplete = (needsParty && party === '') || (isNotice && deliveredOn === '');
  const failure = mutation.isError ? classifyConductError(mutation.error) : null;

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="record-receipt-title" fullWidth maxWidth="sm">
      <DialogTitle id="record-receipt-title">Record a hearing receipt</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            select
            label="What does this receipt show?"
            value={kind}
            onChange={(event) => setKind(event.target.value as HearingReceiptKind)}
          >
            {Object.entries(RECEIPT_KIND_TEXT).map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          {needsParty && (
            <TextField
              select
              required
              label="Who is this about?"
              value={party}
              onChange={(event) => setParty(event.target.value as HearingPartyRole)}
            >
              {Object.entries(PARTY_ROLE_TEXT).map(([value, label]) => (
                <MenuItem key={value} value={value}>{label}</MenuItem>
              ))}
            </TextField>
          )}
          {isNotice && (
            <>
              <TextField
                required
                type="date"
                label="Day the notice was delivered (school time)"
                value={deliveredOn}
                onChange={(event) => setDeliveredOn(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <FormControlLabel
                control={
                  <Checkbox checked={accessible} onChange={(event) => setAccessible(event.target.checked)} />
                }
                label="The notice was given in a format the learner can use (for example large print, audio or a sign-language interpreter)"
              />
            </>
          )}
          {failure && (
            <Alert severity="warning" role="alert">
              {failure.kind === 'denied'
                ? COPY.denied
                : failure.kind === 'offline'
                  ? COPY.offline
                  : failure.kind === 'disabled'
                    ? COPY.disabled
                    : failure.gateText ?? COPY.error}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={disabled || incomplete || mutation.isPending || intentId === ''}
          onClick={() =>
            mutation.mutate(buildReceiptInput(intentId, kind, party, accessible, deliveredOn))
          }
        >
          {mutation.isPending ? 'Saving' : mutation.isError ? COPY.retry : 'Record receipt'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
