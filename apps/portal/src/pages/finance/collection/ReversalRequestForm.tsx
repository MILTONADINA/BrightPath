/**
 * FR-028 (BP-PAYMENT-REVERSAL-001) request form: record one manual reversal of
 * one settlement as a new ledger transition. The body is the declared
 * FinanceLedgerReversalRequestDto. The amount stays an exact decimal string;
 * the currency is typed by the operator and must match the settlement (the
 * server answers 422 on a mismatch). When the reversal exceeds the unallocated
 * value the operator names the allocation to unwind; no implicit order is
 * applied. Nothing is reversed until a different approver applies it.
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { requestReversal, type ReversalRecord } from './collection-reversal-api';
import { CollectionCommitNotices, CollectionFailureNotice, MoneyText } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import {
  emptyReversalFields,
  reversalFieldError,
  toReversalInput,
  type ReversalFields as Fields,
} from './reversal-form';
import { SettlementPicker } from './SettlementPicker';
import { UnwindLinePicker } from './UnwindLinePicker';
import { useCollectionAction } from './use-collection-action';

const GRID = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } } as const;

export function ReversalRequestForm({
  initialSettlementId,
  onRequested,
}: {
  initialSettlementId: string;
  onRequested: (record: ReversalRecord) => void;
}) {
  const [fields, setFields] = useState<Fields>(() => emptyReversalFields(initialSettlementId));
  const [error, setError] = useState<string | null>(null);
  const action = useCollectionAction((intentId) => requestReversal(intentId, toReversalInput(fields)));
  const markSaved = useUnsavedDraft(fields, action.phase === 'running' || action.failure?.kind === 'indeterminate');

  const set = (key: keyof Fields) => (value: string) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed' || action.phase === 'succeeded') action.abandon();
    setFields((prev) => ({ ...prev, [key]: key === 'currency' ? value.toUpperCase() : value }));
  };

  /** A fee line belongs to one payment, so it is dropped when the payment changes. */
  const chooseSettlement = (settlementId: string) => {
    set('settlementId')(settlementId);
    setFields((prev) => ({ ...prev, unwindObligation: '', unwindAmount: '' }));
  };

  /** Runs the request; the parent hears about it only from the server's 2xx. Retry uses the same path. */
  const persist = async () => {
    const record = await action.execute();
    if (record) { markSaved(fields); onRequested(record); }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = reversalFieldError(fields);
    setError(message);
    if (message) return;
    await persist();
  };

  const field = (key: keyof Fields, label: string, extra: Record<string, unknown> = {}) => (
    <TextField
      id={`reversal-${key}`}
      label={label}
      value={fields[key]}
      onChange={(e) => set(key)(e.target.value)}
      {...extra}
    />
  );

  return (
    <Box component="form" noValidate aria-labelledby="reversal-form-title" onSubmit={(e) => { void submit(e); }}>
      <Typography id="reversal-form-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        Request a reversal
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        A reversal is recorded as a new entry; the original payment stays in the history. A
        different finance approver must apply it before anything changes.
      </Typography>
      {action.failure && (
        <CollectionFailureNotice
          failure={action.failure}
          onRetry={action.failure.kind === 'indeterminate' ? () => void persist() : undefined}
          retryLabel="Check again"
        />
      )}
      <CollectionCommitNotices running={action.phase === 'running'} />
      <Box sx={GRID}>
        <SettlementPicker value={fields.settlementId} onChange={chooseSettlement} />
        {field('amount', 'Amount to reverse', { required: true, inputProps: { inputMode: 'decimal', maxLength: 16 } })}
        {field('currency', 'Currency', { required: true, inputProps: { maxLength: 3 }, helperText: 'Same as the payment' })}
        {field('reason', 'Reason', { required: true, multiline: true, inputProps: { maxLength: 500 } })}
        <UnwindLinePicker settlementId={fields.settlementId} value={fields.unwindObligation} onChange={set('unwindObligation')} />
        {field('unwindAmount', 'Amount to unwind', { inputProps: { inputMode: 'decimal', maxLength: 16 } })}
      </Box>
      {error && (
        <Typography role="alert" color="error" sx={{ mt: 1 }}>
          {error}
        </Typography>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={!action.online || action.phase === 'running'}
        sx={{ ...TARGET_SX, mt: 2 }}
      >
        {action.phase === 'running' ? 'Requesting…' : 'Request reversal'}
      </Button>
      {action.phase === 'succeeded' && action.result && (
        <Alert severity="success" role="status" sx={{ mt: 2 }}>
          Reversal requested for <MoneyText money={{ amount: action.result.amount, currency: action.result.currency }} />.
          Status: {action.result.status}. Nothing changes until an approver applies it.
        </Alert>
      )}
    </Box>
  );
}
