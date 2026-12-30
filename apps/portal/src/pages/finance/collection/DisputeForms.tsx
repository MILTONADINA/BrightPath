/**
 * Open and resolve forms of the dispute panel (FR-024, FR-007). Each submit
 * runs online-only under one intent; success is shown only after the server
 * answers, an unknown outcome stays "not confirmed yet", and denied or
 * disabled answers show without a retry. A dispute never edits settlement.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import { useState, type FormEvent } from 'react';
import { openDispute, resolveDispute } from './collection-adjustments-api';
import { isCurrencyCode, isExactDecimal } from './collection-money';
import type { DisputeOutcome, DisputeRecord } from './collection-types';
import { CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { useCollectionAction } from './use-collection-action';

const OUTCOME_TEXT: Record<DisputeOutcome, string> = {
  upheld: 'Upheld (the payer is right)',
  rejected: 'Rejected (the charge stands)',
  withdrawn: 'Withdrawn',
};

export function DisputeOpenForm({ onDone }: { onDone: (row: DisputeRecord) => void }) {
  const [paymentId, setPaymentId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const action = useCollectionAction((intentId) =>
    openDispute(intentId, {
      payment_id: paymentId.trim(),
      amount: amount.trim(),
      currency: currency.trim().toUpperCase(),
      reason: reason.trim(),
    }),
  );
  const amountOk = isExactDecimal(amount.trim());
  const currencyOk = isCurrencyCode(currency.trim().toUpperCase());
  const valid = paymentId.trim().length > 0 && amountOk && currencyOk && reason.trim().length > 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    const row = await action.execute();
    if (row) onDone(row);
  };

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-label="Open a dispute" sx={{ display: 'grid', gap: 2, mb: 2 }}>
      <TextField
        label="Payment reference"
        value={paymentId}
        onChange={(e) => setPaymentId(e.target.value)}
        required
        error={touched && paymentId.trim().length === 0}
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' } }}>
        <TextField
          label="Disputed amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          error={touched && !amountOk}
          helperText="Exact amount, for example 500.00"
        />
        <TextField
          label="Currency code"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          required
          error={touched && !currencyOk}
          helperText="Three letters, for example UGX"
          slotProps={{ htmlInput: { maxLength: 3 } }}
        />
      </Box>
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        multiline
        minRows={2}
        error={touched && reason.trim().length === 0}
      />
      {action.failure && <CollectionFailureNotice failure={action.failure} onRetry={() => void action.execute()} />}
      {action.phase === 'succeeded' && (
        <Alert severity="success" role="status">
          Dispute opened. The disputed amount is held; the payment record is unchanged.
        </Alert>
      )}
      <Button type="submit" variant="contained" disabled={action.phase === 'running' || !action.online} sx={TARGET_SX}>
        Open dispute
      </Button>
    </Box>
  );
}

export function DisputeResolveForm({
  dispute,
  onDone,
  onCancel,
}: {
  dispute: DisputeRecord;
  onDone: (row: DisputeRecord) => void;
  onCancel: () => void;
}) {
  const [outcome, setOutcome] = useState<DisputeOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const action = useCollectionAction((intentId) =>
    resolveDispute(intentId, dispute.id, {
      outcome: outcome as DisputeOutcome,
      reason: reason.trim(),
      expected_version: dispute.version,
    }),
  );
  const valid = outcome !== '' && reason.trim().length > 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    const row = await action.execute();
    if (row) onDone(row);
  };

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-label="Record the dispute outcome" sx={{ display: 'grid', gap: 2, py: 1 }}>
      <FormControl error={touched && outcome === ''}>
        <FormLabel id={`outcome-${dispute.id}`}>Outcome</FormLabel>
        <RadioGroup
          aria-labelledby={`outcome-${dispute.id}`}
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as DisputeOutcome)}
        >
          {(Object.keys(OUTCOME_TEXT) as DisputeOutcome[]).map((key) => (
            <FormControlLabel key={key} value={key} control={<Radio />} label={OUTCOME_TEXT[key]} />
          ))}
        </RadioGroup>
      </FormControl>
      <TextField
        label="Reason for the outcome"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        multiline
        minRows={2}
        error={touched && reason.trim().length === 0}
      />
      {action.failure && <CollectionFailureNotice failure={action.failure} onRetry={() => void action.execute()} />}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" variant="contained" disabled={action.phase === 'running' || !action.online} sx={TARGET_SX}>
          Save outcome
        </Button>
        <Button onClick={onCancel} sx={TARGET_SX}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
