/** One published quote: its status, and the one action that is open to it. */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StripeCardForm } from '@/components/payments/StripeCardForm';
import { StripeProvider } from '@/components/payments/StripeProvider';
import {
  decimalFromMinor,
  platformPaymentFailure,
  readCardCheckout,
  readPlatformPayment,
  startPlatformPayment,
  type PlatformCardCheckout,
  type PlatformPaymentStatus,
} from './platform-payment-api';
import type { ContentIntents } from './use-content-intents';

const STATUS_TEXT: Record<PlatformPaymentStatus['status'], string> = {
  not_started: 'Not started',
  pending: 'Waiting for the payment provider',
  paid: 'Paid',
  failed: 'Failed. Nothing was taken on this attempt.',
  indeterminate: 'Being checked. Do not pay again.',
  quarantined: 'Held for review by BrightPath. Do not pay again.',
};

export function PlatformPaymentPanel({
  paymentId,
  intents,
}: {
  paymentId: string;
  intents: ContentIntents;
}) {
  const client = useQueryClient();
  const key = ['platform-payment', paymentId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => readPlatformPayment(paymentId),
    retry: false,
  });
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<PlatformCardCheckout | null>(null);

  const run = async (step: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await step();
    } catch (failure) {
      setError(platformPaymentFailure(failure, fallback));
    } finally {
      setBusy(false);
    }
  };
  const start = () =>
    run(async () => {
      const content = `start:${paymentId}:${phone}`;
      const data = await startPlatformPayment(intents.intentFor(content), paymentId, phone || null);
      intents.finish(content);
      client.setQueryData(key, data);
    }, 'The payment could not be started. Check the status before trying again.');
  const openCard = () =>
    run(
      async () => setCheckout(await readCardCheckout(paymentId)),
      'The card form could not be loaded.'
    );

  if (query.isPending) return <Typography role="status">Loading payment</Typography>;
  if (query.isError)
    return (
      <Alert
        severity="error"
        role="alert"
        action={
          <Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>
            Retry
          </Button>
        }
      >
        {platformPaymentFailure(query.error, 'Could not load. Try again.')}
      </Alert>
    );
  const data = query.data;
  const card = data.provider === 'stripe';
  return (
    <Box component="section" aria-label="Payment" sx={{ display: 'grid', gap: 2 }}>
      <Typography role="status">
        {data.currency} {decimalFromMinor(data.amount_minor)} · {STATUS_TEXT[data.status]}
      </Typography>
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {!data.available && (data.status === 'not_started' || data.status === 'pending') && (
        <Alert severity="info">Online payment is not available.</Alert>
      )}
      {data.available && data.status === 'not_started' && !card && (
        <TextField
          label="M-Pesa phone number"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      )}
      {data.available && data.status === 'not_started' && (
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={busy || (!card && !phone.trim())}
          onClick={() => void start()}
        >
          {card ? 'Start card payment' : 'Send M-Pesa prompt'}
        </Button>
      )}
      {data.available && data.status === 'pending' && card && !checkout && (
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={busy}
          onClick={() => void openCard()}
        >
          Enter card details
        </Button>
      )}
      {checkout && data.status === 'pending' && (
        <StripeProvider
          clientSecret={checkout.client_secret}
          publishableKey={checkout.publishable_key}
        >
          <StripeCardForm
            amount={decimalFromMinor(data.amount_minor)}
            currency={data.currency}
            onSuccess={() => void query.refetch()}
            onError={setError}
          />
        </StripeProvider>
      )}
      <Button
        sx={{ minHeight: 48 }}
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Check status
      </Button>
    </Box>
  );
}
