import { feePaths, type OwnInvoice, type OwnPayment } from '@/lib/api/own-records';
import { formatDbDate } from '@/lib/db-calendar-date';
import { formatStoredFeeBalance, formatStoredFeeMoney } from '@/lib/fee-currency';
import { RecordSection, type Column } from './RecordSection';

const date = (value: string) => formatDbDate(value, 'd MMM yyyy');

const INVOICE_COLUMNS: ReadonlyArray<Column<OwnInvoice>> = [
  { label: 'Invoice', value: (row) => row.invoice_number },
  { label: 'Due', value: (row) => date(row.due_date) },
  { label: 'Status', value: (row) => row.status },
  { label: 'Amount', value: (row) => formatStoredFeeMoney(row.total_amount, row.currency) },
  { label: 'Paid', value: (row) => formatStoredFeeMoney(row.amount_paid, row.currency) },
  { label: 'Balance', value: (row) => formatStoredFeeBalance(row.total_amount, row.amount_paid, row.currency) },
];

const PAYMENT_COLUMNS: ReadonlyArray<Column<OwnPayment>> = [
  { label: 'Receipt', value: (row) => row.receipt_number },
  { label: 'Date', value: (row) => date(row.payment_date) },
  { label: 'Method', value: (row) => row.payment_method },
  { label: 'Status', value: (row) => row.status },
  { label: 'Amount', value: (row) => formatStoredFeeMoney(row.amount, row.currency) },
];

/** The invoices and payments of the reader (`childId` null) or of one child. */
export function FeeRecords({ childId }: { childId: string | null }) {
  const paths = feePaths(childId);
  return (
    <>
      <RecordSection<OwnInvoice> title="Invoices" path={paths.invoices} empty="No invoices have been issued." columns={INVOICE_COLUMNS} />
      <RecordSection<OwnPayment> title="Payments" path={paths.payments} empty="No payments are recorded." columns={PAYMENT_COLUMNS} />
    </>
  );
}
