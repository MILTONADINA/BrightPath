/**
 * Feature 93 R-11: the school's open BrightPath invoices, picked from the
 * server's list, and the payment of the picked one.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PlatformPaymentPanel } from './PlatformPaymentPanel';
import {
  decimalFromMinor,
  listPlatformBills,
  platformPaymentFailure,
  publishPlatformQuote,
  type PlatformBill,
} from './platform-payment-api';
import { useContentIntents } from './use-content-intents';

const BILLS_KEY = ['platform-payment-bills'] as const;
const keyOf = (bill: PlatformBill) => `${bill.school_id}:${bill.invoice_id}`;

export default function PlatformPaymentsPage() {
  const client = useQueryClient();
  const bills = useQuery({ queryKey: BILLS_KEY, queryFn: listPlatformBills, retry: false });
  const intents = useContentIntents();
  const [selected, setSelected] = useState<{ bill: string; paymentId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (bill: PlatformBill) => {
    setError(null);
    if (bill.payment_id) {
      setSelected({ bill: keyOf(bill), paymentId: bill.payment_id });
      return;
    }
    setBusy(true);
    setSelected(null);
    try {
      const published = await publishPlatformQuote(intents.intentFor(keyOf(bill)), bill);
      intents.finish(keyOf(bill));
      setSelected({ bill: keyOf(bill), paymentId: published.payment_id });
      await client.invalidateQueries({ queryKey: BILLS_KEY });
    } catch (failure) {
      setError(platformPaymentFailure(failure, 'This invoice could not be prepared for payment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 720, display: 'grid', gap: 2 }}>
      <Typography variant="h4" component="h1">
        Pay BrightPath
      </Typography>
      {bills.isPending && <Typography role="status">Loading invoices</Typography>}
      {bills.isError && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button sx={{ minHeight: 48 }} onClick={() => void bills.refetch()}>
              Retry
            </Button>
          }
        >
          {platformPaymentFailure(bills.error, 'Could not load. Try again.')}
        </Alert>
      )}
      {bills.isSuccess && bills.data.length === 0 && <Typography>No invoice is due.</Typography>}
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {bills.isSuccess && (
        <List aria-label="Invoices due">
          {bills.data.map((bill) => (
            <ListItem key={keyOf(bill)} disablePadding>
              <ListItemButton
                sx={{ minHeight: 48 }}
                disabled={busy}
                selected={selected?.bill === keyOf(bill)}
                onClick={() => void pick(bill)}
              >
                <ListItemText
                  primary={`${bill.invoice_number} · ${bill.school_name}`}
                  secondary={`${bill.currency} ${decimalFromMinor(bill.due_minor)} due ${bill.due_date}`}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
      {selected && (
        <PlatformPaymentPanel
          key={selected.paymentId}
          paymentId={selected.paymentId}
          intents={intents}
        />
      )}
    </Box>
  );
}
