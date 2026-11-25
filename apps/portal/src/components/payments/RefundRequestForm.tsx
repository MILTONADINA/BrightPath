/**
 * FR-029 / BP-PAYMENT-REFUND-001 refund request form (MUI v7 only).
 *
 * Requests one measured ledger refund through POST /finance/refunds under a
 * stable Idempotency-Key. The destination is the closed cash | bank set and
 * carries the reference that destination requires: cash custody evidence, or
 * the bank destination reference. A card/Stripe refund is not available in
 * this release (the route answers 404 RELEASE.OPERATION.DISABLED), so the form
 * says so instead of offering a provider action.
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
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { useRefundPayment } from '@/hooks/queries/usePayments';
import { classifyLedgerRefundFailure } from '@/lib/api/financial/ledger-refund-failure';
import {
  newLedgerRefundOperationId,
  validateLedgerRefundRequest,
  type LedgerRefundDestination,
} from '@/lib/api/financial/ledger-refund-wire';

const STATUS_TEXT: Record<string, string> = {
  requested: 'Requested — it waits for a different person to approve it.',
  applied: 'Applied in the ledger. It is not a payment and its payout is confirmed separately.',
  rejected: 'Rejected — the money was not refunded.',
};

export function RefundRequestForm() {
  const refund = useRefundPayment();
  const [paymentId, setPaymentId] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [destinationKind, setDestinationKind] = useState<LedgerRefundDestination>('cash');
  const [destinationRef, setDestinationRef] = useState('');
  const [custodyEvidenceRef, setCustodyEvidenceRef] = useState('');
  const [operationId, setOperationId] = useState(() => newLedgerRefundOperationId());
  const [touched, setTouched] = useState(false);

  const issues = validateLedgerRefundRequest(
    { paymentId, reason, destinationKind, destinationRef, custodyEvidenceRef, operationId },
    { amount },
  );
  const issueFor = (field: (typeof issues)[number]['field']) =>
    touched ? issues.find((issue) => issue.field === field)?.message : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (issues.length > 0 || refund.isPending) return;
    refund.mutate(
      {
        paymentId: paymentId.trim(),
        reason: reason.trim(),
        destinationKind,
        operationId,
        ...(destinationKind === 'cash'
          ? { custodyEvidenceRef: custodyEvidenceRef.trim() }
          : { destinationRef: destinationRef.trim() }),
        amount,
      },
      {
        onSuccess: () => {
          setPaymentId('');
          setAmount('');
          setReason('');
          setDestinationRef('');
          setCustodyEvidenceRef('');
          setTouched(false);
          setOperationId(newLedgerRefundOperationId());
        },
      },
    );
  };

  const failure = refund.error
    ? classifyLedgerRefundFailure(refund.error, { effectful: true })
    : null;

  return (
    <Box
      component="section"
      aria-labelledby="refund-request-title"
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 3, mb: 3 }}
    >
      <Typography id="refund-request-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        Request a refund
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        A refund is recorded in the ledger against one settled payment. A second person must approve it
        whatever the amount. Stripe/card refunds are not available: request a cash or bank refund here.
      </Typography>
      {failure && (
        <Alert severity={failure.kind === 'disabled' ? 'info' : 'error'} role="alert" sx={{ mb: 2 }}>
          {failure.message}
        </Alert>
      )}
      {refund.isSuccess && refund.data && (
        <Alert severity="success" role="status" sx={{ mb: 2 }}>
          Refund {refund.data.status} for {refund.data.amount} {refund.data.currency}.{' '}
          {STATUS_TEXT[refund.data.status] ?? 'The ledger recorded this refund.'}
        </Alert>
      )}
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
        <TextField
          label="Payment ID"
          value={paymentId}
          onChange={(event) => setPaymentId(event.target.value)}
          required
          disabled={refund.isPending}
          error={Boolean(issueFor('paymentId'))}
          helperText={issueFor('paymentId') ?? 'The UUID of the settled payment being refunded.'}
        />
        <TextField
          label="Refund amount"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          required
          disabled={refund.isPending}
          error={Boolean(issueFor('amount'))}
          helperText={issueFor('amount') ?? 'Exact amount, for example 500.00. It is never rounded.'}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        />
        <TextField
          label="Reason for the refund"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          multiline
          minRows={2}
          disabled={refund.isPending}
          error={Boolean(issueFor('reason'))}
          helperText={issueFor('reason') ?? 'At least 5 characters; it stays on the ledger fact.'}
        />
        <FormControl>
          <FormLabel id="refund-destination-label">Refund destination</FormLabel>
          <RadioGroup
            row
            aria-labelledby="refund-destination-label"
            value={destinationKind}
            onChange={(event) => setDestinationKind(event.target.value as LedgerRefundDestination)}
          >
            <FormControlLabel value="cash" control={<Radio />} label="Cash payout" />
            <FormControlLabel value="bank" control={<Radio />} label="Bank transfer" />
          </RadioGroup>
        </FormControl>
        {destinationKind === 'cash' ? (
          <TextField
            label="Cash custody evidence reference"
            value={custodyEvidenceRef}
            onChange={(event) => setCustodyEvidenceRef(event.target.value)}
            required
            disabled={refund.isPending}
            error={Boolean(issueFor('custodyEvidenceRef'))}
            helperText={issueFor('custodyEvidenceRef') ?? 'Who paid the cash out, and when.'}
          />
        ) : (
          <TextField
            label="Bank destination reference"
            value={destinationRef}
            onChange={(event) => setDestinationRef(event.target.value)}
            required
            disabled={refund.isPending}
            error={Boolean(issueFor('destinationRef'))}
            helperText={issueFor('destinationRef') ?? 'The bank account or transfer reference for this refund.'}
          />
        )}
        <Box>
          <Button type="submit" variant="contained" disabled={refund.isPending}>
            {refund.isPending ? 'Requesting refund…' : 'Request refund'}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
