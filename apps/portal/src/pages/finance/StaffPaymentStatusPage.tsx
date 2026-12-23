/**
 * Feature 19 AC-SCREENS-J076-4: one recorded payment, for finance staff.
 *
 * Reads only GET /finance/payments/{paymentId}. The status shown is the stored
 * one; a read that fails shows no status at all.
 */
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { fetchPaymentById } from '@/lib/api/financial/payments';
import type { Payment } from '@/lib/api/financial/payment-contract-types';
import { formatExactMoneyForDisplay } from '@/lib/exact-money-display';
import {
  LoadingState,
  StatusLabel,
  ValueList,
  type StatusTone,
} from './adjustments/components/AdjustmentsStatus';

const TONES: Readonly<Record<string, StatusTone>> = {
  completed: 'done',
  pending: 'waiting',
  failed: 'stopped',
  cancelled: 'stopped',
};

function money(amount: string, currency: string | null | undefined): string {
  const shown = formatExactMoneyForDisplay(amount, { minimumFractionDigits: 2 }) ?? amount;
  return currency ? `${currency} ${shown}` : `${shown} (currency not recorded)`;
}

function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return <Alert severity="warning">Payment not found.</Alert>;
  if (status === 403) return <Alert severity="warning">You do not have access to this payment.</Alert>;
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
          Try again
        </Button>
      }
    >
      Could not load. Try again.
    </Alert>
  );
}

function PaymentFacts({ payment }: { payment: Payment }) {
  return (
    <>
      <Box data-testid="payment-status" sx={{ my: 2 }}>
        <StatusLabel tone={TONES[payment.status] ?? 'unknown'} label={payment.status} />
      </Box>
      <ValueList
        items={[
          ['Amount', money(payment.amount, payment.currency)],
          ['Receipt number', payment.receipt_number],
          ['Method', payment.payment_method.replaceAll('_', ' ')],
          ['Payment date', payment.payment_date.slice(0, 10)],
        ]}
      />
    </>
  );
}

export default function StaffPaymentStatusPage() {
  const { paymentId = '' } = useParams();
  const query = useQuery<Payment>({
    queryKey: ['finance', 'staff-payment', paymentId],
    queryFn: () => fetchPaymentById(paymentId),
    enabled: paymentId !== '',
    retry: false,
  });

  return (
    <Box sx={{ maxWidth: '48rem' }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Payment status
      </Typography>
      {query.isPending || query.isFetching ? (
        <LoadingState label="Loading payment" />
      ) : query.isError ? (
        <ReadFailure error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <PaymentFacts payment={query.data} />
      )}
    </Box>
  );
}
