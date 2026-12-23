/**
 * Feature 19 AC-SCREENS-J076-4: one recorded payment, for finance staff.
 *
 * Reads only GET /finance/payments/{paymentId}. The status shown is the stored
 * one; a read that fails shows no status at all.
 */
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { fetchPaymentById } from '@/lib/api/financial/payments';
import type { Payment } from '@/lib/api/financial/payment-contract-types';
import {
  LoadingState,
  StatusLabel,
  ValueList,
  type StatusTone,
} from './adjustments/components/AdjustmentsStatus';
import { recordMoney } from './record-money-helper';
import { RecordReadFailure } from './RecordReadFailure';

const TONES: Readonly<Record<string, StatusTone>> = {
  completed: 'done',
  pending: 'waiting',
  failed: 'stopped',
  cancelled: 'stopped',
};

function PaymentFacts({ payment }: { payment: Payment }) {
  return (
    <>
      <Box data-testid="payment-status" sx={{ my: 2 }}>
        <StatusLabel tone={TONES[payment.status] ?? 'unknown'} label={payment.status} />
      </Box>
      <ValueList
        items={[
          ['Amount', recordMoney(payment.amount, payment.currency)],
          ['Receipt number', payment.receipt_number],
          ['Method', payment.payment_method.replaceAll('_', ' ')],
          ['Payment date', payment.payment_date.slice(0, 10)],
        ]}
      />
      {payment.invoices ? (
        <Link
          component={RouterLink}
          to={`/finance/invoices/${payment.invoices.id}/report`}
          sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48 }}
        >
          {`Report for invoice ${payment.invoices.invoice_number}`}
        </Link>
      ) : null}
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
        <RecordReadFailure record="Payment" error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <PaymentFacts payment={query.data} />
      )}
    </Box>
  );
}
