/**
 * The step open to a held payment: draft an exit, approve one as a second
 * operator, or record the provider's return. The server decides each of them.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useCollectionIntent } from '@/pages/finance/collection/use-collection-intent';
import { decimalFromMinor, platformPaymentFailure } from '@/pages/finance/platform-payments/platform-payment-api';
import { approveExit, draftExit, recordReturn, type HeldExitKind, type ReviewItem } from './platform-payment-review-api';

const EXIT_TEXT: Record<HeldExitKind, string> = {
  apply: 'Apply to an invoice',
  return_owed: 'Return the money',
};
const TARGET = { minHeight: 48 };

export function HeldExitActions({
  item,
  operatorId,
  onDone,
}: {
  item: ReviewItem;
  operatorId: string;
  onDone: () => Promise<unknown>;
}) {
  const { offer, exit, invoices } = item.held;
  const [kind, setKind] = useState<HeldExitKind>('return_owed');
  const [invoice, setInvoice] = useState('');
  const [reason, setReason] = useState('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drafting = useCollectionIntent();
  const deciding = useCollectionIntent();

  const run = async (intent: ReturnType<typeof useCollectionIntent>, step: (id: string) => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await step(intent.intentFor());
      intent.finish();
      await onDone();
    } catch (failure) {
      // A changed form is a new action, never a replay under the old intent.
      intent.finish();
      setError(platformPaymentFailure(failure, 'The server refused this step. Reload and check the payment.'));
    } finally {
      setBusy(false);
    }
  };
  const failure = error && <Alert severity="error" role="alert">{error}</Alert>;
  const approved = exit?.approved_by ? exit : null;

  if (approved) {
    if (approved.provider_return_ref)
      return <Typography>Returned at the provider: {approved.provider_return_ref}</Typography>;
    return (
      <Box sx={{ display: 'grid', gap: 1 }}>
        <Typography>Money is owed back. Return it at the provider, then record the provider's return reference.</Typography>
        {failure}
        <TextField label="Provider return reference" value={ref} onChange={(event) => setRef(event.target.value)} />
        <Button sx={TARGET} variant="outlined" disabled={busy || !ref.trim()}
          onClick={() => void run(deciding, (id) => recordReturn(id, approved.exit_id, ref.trim()))}>
          Record return
        </Button>
      </Box>
    );
  }
  if (!offer) return <Typography>No decision is open for this payment.</Typography>;
  const own = exit?.drafted_by === operatorId;
  const chosen = offer === 'apply' ? kind : 'return_owed';
  const ready = reason.trim() && (chosen === 'return_owed' || invoices.some((open) => open.invoice_id === invoice));
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {failure}
      {exit && (
        <>
          <Typography>
            Drafted: {EXIT_TEXT[exit.exit]}
            {exit.exit === 'apply' &&
              ` ${invoices.find((open) => open.invoice_id === exit.invoice_id)?.invoice_number ?? '(invoice no longer open)'}`}
            . Reason: {exit.reason}
          </Typography>
          {own && <Typography>A second operator must approve your draft.</Typography>}
          <Button sx={TARGET} variant="contained" disabled={busy || own}
            onClick={() => void run(deciding, (id) => approveExit(id, exit.exit_id))}>
            Approve
          </Button>
        </>
      )}
      <TextField select label="Exit" value={chosen} onChange={(event) => setKind(event.target.value as HeldExitKind)}>
        {offer === 'apply' && <MenuItem value="apply">{EXIT_TEXT.apply}</MenuItem>}
        <MenuItem value="return_owed">{EXIT_TEXT.return_owed}</MenuItem>
      </TextField>
      {chosen === 'apply' && (
        <TextField select label="Invoice" value={invoice} onChange={(event) => setInvoice(event.target.value)}
          helperText={invoices.length === 0 ? 'No open invoice has exactly this amount.' : undefined}>
          {invoices.map((open) => (
            <MenuItem key={open.invoice_id} value={open.invoice_id}>
              {open.invoice_number} · {item.currency} {decimalFromMinor(open.outstanding_minor)}
            </MenuItem>
          ))}
        </TextField>
      )}
      <TextField label="Reason" multiline value={reason} inputProps={{ maxLength: 1000 }}
        onChange={(event) => setReason(event.target.value)} />
      <Button sx={TARGET} variant="outlined" disabled={busy || !ready}
        onClick={() => void run(drafting, (id) => draftExit(id, item.payment_id, {
          exit: chosen,
          reason: reason.trim(),
          ...(chosen === 'apply' ? { invoice_id: invoice } : {}),
        }))}>
        Save draft
      </Button>
    </Box>
  );
}
