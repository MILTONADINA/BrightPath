/**
 * Explicit allocation of settled value to named obligations (US-19.4 portal
 * half, FR-022). The body is the declared FinanceLedgerAllocateDto: the
 * settlement's own currency plus `lines` of obligation id and exact amount.
 * Headroom, payer, learner and currency are enforced by the server (409
 * conflict / 422 mismatch); there is no automatic or oldest-first split.
 *
 * The route declares no "eligible obligations" read, so the operator names the
 * obligation by id rather than choosing from a list the API cannot supply.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { allocateSettlement } from './collection-api';
import { isExactDecimal } from './collection-money';
import type { AllocationResult, Settlement, SettlementSummary } from './collection-types';
import { isUuid } from './collection-ids';
import { CollectionFailureNotice, TARGET_SX } from './CollectionStates';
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
      lines: [{ obligation_id: obligationId.trim(), amount: amount.trim() }],
    }),
  );

  const edit = (apply: () => void) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed') action.abandon();
    apply();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!obligationId.trim()) return setError('Enter the fee this payment applies to.');
    if (!isUuid(obligationId)) return setError('Enter the fee as a UUID.');
    if (!isExactDecimal(amount)) {
      return setError('Enter the amount using digits, with an optional decimal part.');
    }
    setError(null);
    const result = await action.execute();
    if (result) {
      setObligationId('');
      setAmount('');
      onAllocated(result);
    }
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
          onRetry={action.failure.kind === 'indeterminate' ? () => void action.execute() : undefined}
          retryLabel="Check again"
        />
      )}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' } }}>
        <TextField
          id="allocation-obligation"
          label="Fee (obligation UUID)"
          value={obligationId}
          onChange={(e) => edit(() => setObligationId(e.target.value))}
          inputProps={{ maxLength: 36 }}
          required
        />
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
