/**
 * Feature 19 AC-SCREENS-ENTRY-5: the invoice and payment rows of a learner's
 * statement, with exact stored amounts and a link to each staff screen.
 */
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { fetchStudentStatement } from '@/lib/api/financial/student-statement';
import { StatusLabel, type StatusTone } from '../adjustments/components/AdjustmentsStatus';
import { recordMoney } from '../record-money-helper';

type Statement = Awaited<ReturnType<typeof fetchStudentStatement>>;

const TONES: Readonly<Record<string, StatusTone>> = {
  paid: 'done',
  completed: 'done',
  partial: 'waiting',
  pending: 'waiting',
  overdue: 'waiting',
  failed: 'stopped',
  cancelled: 'stopped',
};

const status = (value: string) => <StatusLabel tone={TONES[value] ?? 'unknown'} label={value} />;

const rowLink = (to: string, label: string) => (
  <Link component={RouterLink} to={to} sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48 }}>
    {label}
  </Link>
);

function RecordTable({ name, heads, children }: { name: string; heads: string[]; children: ReactNode }) {
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mt: 3 }}>
        {name}
      </Typography>
      <TableContainer>
        <Table size="small" aria-label={name}>
          <TableHead>
            <TableRow>
              {heads.map((head) => (
                <TableCell key={head}>{head}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>{children}</TableBody>
        </Table>
      </TableContainer>
    </>
  );
}

export function InvoiceRows({ invoices }: { invoices: Statement['invoices'] }) {
  if (invoices.length === 0) {
    return <Typography sx={{ mt: 3 }}>No invoices for this learner.</Typography>;
  }
  return (
    <RecordTable name="Invoices" heads={['Invoice', 'Status', 'Total', 'Paid', 'Due date']}>
      {invoices.map((invoice) => (
        <TableRow key={invoice.id}>
          <TableCell>{rowLink(`/finance/invoices/${invoice.id}/report`, invoice.invoice_number)}</TableCell>
          <TableCell>{status(invoice.status)}</TableCell>
          <TableCell>{recordMoney(invoice.total_amount, invoice.currency)}</TableCell>
          <TableCell>{recordMoney(invoice.paid_amount, invoice.currency)}</TableCell>
          <TableCell>{invoice.due_date.slice(0, 10)}</TableCell>
        </TableRow>
      ))}
    </RecordTable>
  );
}

export function PaymentRows({ payments }: { payments: Statement['payments'] }) {
  if (payments.length === 0) {
    // A manual settlement is a ledger fact, not a payment row (FR-028).
    return (
      <Typography sx={{ mt: 3 }}>
        No payments are listed for this learner. An invoice&apos;s Paid figure can include ledger settlements.
      </Typography>
    );
  }
  return (
    <RecordTable name="Payments" heads={['Payment', 'Status', 'Date', 'Method', 'Reference']}>
      {payments.map((payment) => (
        <TableRow key={payment.id}>
          <TableCell>
            {rowLink(`/finance/payments/${payment.id}`, `Payment of ${recordMoney(payment.amount, payment.currency)}`)}
          </TableCell>
          <TableCell>{status(payment.status)}</TableCell>
          <TableCell>{payment.payment_date.slice(0, 10)}</TableCell>
          <TableCell>{payment.payment_method.replace(/_/g, ' ')}</TableCell>
          <TableCell>{payment.payment_reference ?? 'Not recorded'}</TableCell>
        </TableRow>
      ))}
    </RecordTable>
  );
}
