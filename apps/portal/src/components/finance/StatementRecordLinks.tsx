/**
 * Feature 19 AC-SCREENS-J076-5: the way in from a loaded statement to one
 * payment and one invoice report. It reads nothing of its own.
 */
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { recordMoney } from '@/pages/finance/record-money-helper';
import { isWireRecord, isWireString } from '@/lib/api/financial/wire-response-validation';
import { portalRouteInBuild } from '@/routes/release-profile-routes';

interface StatementInvoiceRecord {
  id: string;
  invoice_number: string;
}

interface StatementPaymentRecord {
  id: string;
  amount: string;
  currency: string;
  payment_date: string;
}

interface StatementRecordLinksProps {
  invoices: readonly unknown[];
  payments: readonly unknown[];
}

const isInvoice = (row: unknown): row is StatementInvoiceRecord =>
  isWireRecord(row) && isWireString(row.id) && isWireString(row.invoice_number);

const isPayment = (row: unknown): row is StatementPaymentRecord =>
  isWireRecord(row) && isWireString(row.id) && isWireString(row.amount)
  && isWireString(row.currency) && isWireString(row.payment_date);

const LINK_SX = { display: 'flex', alignItems: 'center', minHeight: 48 } as const;

export function StatementRecordLinks({ invoices, payments }: StatementRecordLinksProps) {
  const admitted = useIsOperationAdmitted('BP-STATEMENT-VIEW-001');
  if (!admitted) return null;
  const reports = portalRouteInBuild('/finance/invoices/:invoiceId/report') ? invoices.filter(isInvoice) : [];
  const statuses = portalRouteInBuild('/finance/payments/:paymentId') ? payments.filter(isPayment) : [];
  if (reports.length === 0 && statuses.length === 0) return null;

  return (
    <Box component="nav" aria-label="Statement records" sx={{ maxHeight: 240, overflowY: 'auto' }}>
      {reports.map((invoice) => (
        <Link key={invoice.id} component={RouterLink} to={`/finance/invoices/${invoice.id}/report`} sx={LINK_SX}>
          {`Report for invoice ${invoice.invoice_number}`}
        </Link>
      ))}
      {statuses.map((payment) => (
        <Link key={payment.id} component={RouterLink} to={`/finance/payments/${payment.id}`} sx={LINK_SX}>
          {`Payment on ${payment.payment_date.slice(0, 10)}, ${recordMoney(payment.amount, payment.currency)}`}
        </Link>
      ))}
    </Box>
  );
}
