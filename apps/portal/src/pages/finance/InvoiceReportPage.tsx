/**
 * Feature 19 AC-SCREENS-J080-3: one invoice's report data, for finance staff.
 *
 * Reads only GET /finance/invoices/{invoiceId}/pdf-data and prints what it
 * read. An amount that was not read is never shown.
 */
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import PrintIcon from '@mui/icons-material/Print';
import {
  fetchInvoiceForPDF,
  type InvoiceWithDetails,
} from '@/lib/api/financial/invoice-documents';
import {
  LoadingState,
  StatusLabel,
  ValueList,
  type StatusTone,
} from './adjustments/components/AdjustmentsStatus';
import { recordMoney } from './record-money-helper';
import { RecordNotFound, RecordReadFailure } from './RecordReadFailure';

const TONES: Readonly<Record<string, StatusTone>> = {
  paid: 'done',
  partial: 'waiting',
  pending: 'waiting',
  sent: 'waiting',
  overdue: 'waiting',
  cancelled: 'stopped',
  void: 'stopped',
};

const day = (value: string | null | undefined) => value?.slice(0, 10) ?? 'Not recorded';

function learner(students: InvoiceWithDetails['students']): string {
  const name =
    students?.profiles?.full_name ||
    [students?.first_name, students?.last_name].filter(Boolean).join(' ') ||
    'Not recorded';
  return students?.admission_number ? `${name} (${students.admission_number})` : name;
}

function ItemsTable({ invoice }: { invoice: InvoiceWithDetails }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Invoice items">
        <TableHead>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(invoice.invoiceItems ?? []).map((item, index) => (
            <TableRow key={item.id ?? index}>
              <TableCell>{item.description}</TableCell>
              <TableCell align="right">{recordMoney(item.amount, invoice.currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function InvoiceReport({ invoice }: { invoice: InvoiceWithDetails }) {
  return (
    <>
      <Box data-testid="invoice-status" sx={{ my: 2 }}>
        <StatusLabel tone={TONES[invoice.status ?? ''] ?? 'unknown'} label={invoice.status ?? 'not recorded'} />
      </Box>
      <ValueList
        items={[
          ['Invoice number', invoice.invoice_number],
          ['Learner', learner(invoice.students)],
          ['Issue date', day(invoice.issue_date)],
          ['Due date', day(invoice.due_date)],
        ]}
      />
      <ItemsTable invoice={invoice} />
      <ValueList
        items={[
          ['Total', recordMoney(invoice.total_amount, invoice.currency)],
          ['Paid', recordMoney(invoice.amount_paid, invoice.currency)],
          ['Balance', recordMoney(invoice.balance, invoice.currency)],
        ]}
      />
      <Button
        variant="outlined"
        startIcon={<PrintIcon />}
        onClick={() => window.print()}
        sx={{ minHeight: 48, displayPrint: 'none' }}
      >
        Print
      </Button>
    </>
  );
}

export default function InvoiceReportPage() {
  const { invoiceId = '' } = useParams();
  const query = useQuery<InvoiceWithDetails>({
    queryKey: ['finance', 'invoice-report', invoiceId],
    queryFn: () => fetchInvoiceForPDF(invoiceId),
    enabled: invoiceId !== '',
    retry: false,
  });

  return (
    <Box sx={{ maxWidth: '48rem' }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Invoice report
      </Typography>
      {query.isPending || query.isFetching ? (
        <LoadingState label="Loading invoice" />
      ) : query.isError ? (
        <RecordReadFailure record="Invoice" error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data?.id ? (
        <InvoiceReport invoice={query.data} />
      ) : (
        // FinanceInvoiceOpsService.getPdfData answers null for no such invoice.
        <RecordNotFound record="Invoice" />
      )}
    </Box>
  );
}
