/**
 * Explicit allocation of settled value to named obligations (US-19.4 portal
 * half, FR-022). The body is the declared FinanceLedgerAllocateDto: the
 * settlement's own currency plus `lines` of obligation id and exact amount.
 * Headroom, payer, learner and currency are enforced by the server (409
 * conflict / 422 mismatch); there is no automatic or oldest-first split.
 *
 * The operator picks the obligation from the settlement learner's outstanding
 * invoices (ObligationPicker); the picked invoice id is the line's
 * `obligation_id`.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { allocateSettlement } from './collection-api';
import { isExactDecimal } from './collection-money';
import type { AllocationResult, Settlement, SettlementSummary } from './collection-types';
import { CollectionCommitNotices, CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { ObligationPicker } from './ObligationPicker';
import { useCollectionAction } from './use-collection-action';

export function AllocationForm({
  settlement,
  summary,
  onAllocated,
}: {
  settlement: Settlement;
  summary: SettlementSummary;
  onAllocated: (result: AllocationResult) => void;
}) {
  const currency = settlement.money.currency;
  const [obligationId, setObligationId] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const action = useCollectionAction((intentId) =>
    allocateSettlement(intentId, settlement.id, {
      currency,
      lines: [{ obligation_id: obligationId, amount: amount.trim() }],
    }),
  );

  const edit = (apply: () => void) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed') action.abandon();
    apply();
  };

  /** Runs the allocation; the parent hears about it only from the server's 2xx. Retry uses the same path. */
  const persist = async () => {
    const result = await action.execute();
    if (result) {
      setObligationId('');
      setAmount('');
      onAllocated(result);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!obligationId) return setError('Choose the fee this payment applies to.');
    if (!isExactDecimal(amount)) {
      return setError('Enter the amount using digits, with an optional decimal part.');
    }
    setError(null);
    await persist();
  };

  if (!summary.is_settled) {
    return (
      <Typography role="status" color="text.secondary">
        This payment is not settled yet, so it cannot be applied to a fee. Nothing is allocated
        until the payment is confirmed in the ledger.
      </Typography>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-labelledby="allocation-form-title">
      <Typography id="allocation-form-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        Apply to a fee
      </Typography>
      {action.failure && (
        <CollectionFailureNotice
          failure={action.failure}
          onRetry={action.failure.kind === 'indeterminate' ? () => void persist() : undefined}
          retryLabel="Check again"
        />
      )}
      <CollectionCommitNotices running={action.phase === 'running'} />
      <ObligationPicker
        studentId={settlement.student_id}
        currency={currency}
        value={obligationId}
        onChange={(id) => edit(() => setObligationId(id))}
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <TextField
          id="allocation-amount"
          label="Amount to apply"
          value={amount}
          onChange={(e) => edit(() => setAmount(e.target.value))}
          inputProps={{ inputMode: 'decimal', maxLength: 25 }}
          required
        />
        <TextField
          id="allocation-currency"
          label="Currency"
          value={currency}
          InputProps={{ readOnly: true }}
          helperText="Same as the payment"
        />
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
        {action.phase === 'running' ? 'Applying…' : 'Apply amount'}
      </Button>
    </Box>
  );
}
