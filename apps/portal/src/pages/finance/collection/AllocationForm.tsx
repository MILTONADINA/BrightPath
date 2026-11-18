/**
 * Explicit allocation of settled value to one obligation (US-19.4 portal
 * half). The currency is the settlement's own and cannot be changed; only
 * obligations in that same currency are offered. The amount stays an exact
 * decimal string. Headroom, payer, learner and currency are enforced by the
 * server (409 conflict / 422); there is no automatic or oldest-first split.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { allocateSettlement } from './collection-api';
import { formatMoney, isExactDecimal } from './collection-money';
import type { Settlement } from './collection-types';
import { CollectionFailureNotice, TARGET_SX } from './CollectionStates';
import { useCollectionAction } from './use-collection-action';

export function AllocationForm({
  settlement,
  onAllocated,
}: {
  settlement: Settlement;
  onAllocated: (next: Settlement) => void;
}) {
  const currency = settlement.settled.currency;
  const eligible = settlement.eligible_obligations.filter((o) => o.outstanding.currency === currency);
  const [obligationId, setObligationId] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const action = useCollectionAction((intentId) =>
    allocateSettlement(intentId, settlement.id, { obligation_id: obligationId, amount: amount.trim(), currency }),
  );
  const allocatable = settlement.state === 'settled';

  const edit = (apply: () => void) => {
    if (action.phase === 'failed') action.abandon();
    apply();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!obligationId) return setError('Choose the fee to apply this payment to.');
    if (!isExactDecimal(amount)) return setError('Enter the amount using digits, with an optional decimal part.');
    setError(null);
    const next = await action.execute();
    if (next) {
      setObligationId('');
      setAmount('');
      onAllocated(next);
    }
  };

  if (!allocatable) {
    return (
      <Typography role="status" color="text.secondary">
        This payment is not settled yet, so it cannot be applied to a fee. Nothing is allocated
        until the payment is confirmed in the ledger.
      </Typography>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="allocation-form-title">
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
      {eligible.length === 0 ? (
        <Typography role="status" color="text.secondary">
          No open fee in {currency} is linked to this payment. The value stays unapplied.
        </Typography>
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' } }}>
          <TextField
            select
            id="allocation-obligation"
            label="Fee"
            value={obligationId}
            onChange={(e) => edit(() => setObligationId(e.target.value))}
            required
          >
            {eligible.map((o) => (
              <MenuItem key={o.id} value={o.id} sx={{ minHeight: 48 }}>
                {`${o.learner_display_name}: ${o.description} (outstanding ${formatMoney(o.outstanding)})`}
              </MenuItem>
            ))}
          </TextField>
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
      )}
      {error && (
        <Typography role="alert" color="error" sx={{ mt: 1 }}>
          {error}
        </Typography>
      )}
      {eligible.length > 0 && (
        <Button
          type="submit"
          variant="contained"
          disabled={!action.online || action.phase === 'running'}
          sx={{ ...TARGET_SX, mt: 2 }}
        >
          {action.phase === 'running' ? 'Applying…' : 'Apply amount'}
        </Button>
      )}
    </Box>
  );
}
