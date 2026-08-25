/**
 * Sub-components for ChildFees page: InvoicesTable and PaymentHistoryTable
 */

import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { formatCalendarDate } from "@/lib/format-calendar-date";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import Box from "@mui/material/Box";
import { useGenerateReceiptPDF } from "@/hooks/usePdf";
import { getStatusIcon, getStatusBadgeVariant } from "./ChildFeesComponents.helpers";

/**
 * A widened view of the rows GET /finance/students/:id/invoices returns
 * (StudentInvoice). Kept structural rather than importing the API type so the
 * table stays usable from either fee page, but every field the wire actually
 * sends must be OPTIONAL here — narrowing one to a required field is what
 * stopped the real payload assigning to this prop.
 */
interface Invoice {
  id: string;
  invoice_number?: string;
  currency?: string | null;
  description?: string;
  due_date?: string;
  total_amount?: string;
  paid_amount?: string;
  status: string;
  terms?: { name?: string } | null;
  academic_years?: { name?: string } | null;
  [key: string]: unknown;
}

interface InvoicesTableProps {
  invoices?: Invoice[];
  isLoading: boolean;
  childName?: string;
}

export function InvoicesTable({ invoices, isLoading, childName }: InvoicesTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DescriptionIcon sx={{ height: 20, width: 20 }} />
          Fee Statements
        </CardTitle>
        <CardDescription>All invoices for {childName}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Skeleton sx={{ height: 48, width: '100%' }} />
            <Skeleton sx={{ height: 48, width: '100%' }} />
            <Skeleton sx={{ height: 48, width: '100%' }} />
          </Box>
        ) : !invoices || invoices.length === 0 ? (
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              No invoices found for this student.
            </AlertDescription>
          </Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Paid</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => {
                const total = invoice.total_amount ?? '0.00';
                const paid = invoice.paid_amount ?? '0.00';

                return (
                  <TableRow key={invoice.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{invoice.invoice_number}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <div>{invoice.description || "School Fees"}</div>
                        {invoice.terms?.name && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {invoice.terms.name}
                            {invoice.academic_years?.name && ` - ${invoice.academic_years.name}`}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    {/* due_date is invoices.due_date (@db.Date): a calendar date, so it
                        must not be shifted by the viewer's timezone. */}
                    <TableCell>{formatCalendarDate(invoice.due_date)}</TableCell>
                    {/* Each row carries its OWN unit: invoices.currency is
                        VARCHAR(3) DEFAULT 'KES', not a constant. These three
                        cells used to omit the argument entirely and so labelled
                        every school's fees "KSh" — while the tiles on the same
                        page already read invoice.currency. A stored NULL is a
                        legacy KES row; a MISSING field fails closed rather than
                        inventing a denomination. */}
                    <TableCell sx={{ textAlign: 'right' }}>{formatStoredFeeMoney(total, invoice.currency)}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{formatStoredFeeMoney(paid, invoice.currency)}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>{formatStoredFeeBalance(total, paid, invoice.currency)}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(invoice.status)} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: 'fit-content' }}>
                        {getStatusIcon(invoice.status)}
                        {invoice.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

interface Payment {
  id: string;
  payment_date?: string;
  created_at?: string;
  payment_method?: string;
  payment_reference?: string;
  amount?: string;
  /** payments.currency is its own column — a payment need not match the
   *  invoice's unit (a refund/settlement can be booked in another). */
  currency?: string | null;
  status: string;
  invoices?: {
    invoice_number?: string;
    notes?: string;
  } | null;
  [key: string]: unknown;
}

interface PaymentHistoryTableProps {
  payments?: Payment[];
  isLoading: boolean;
  studentId: string;
}

export function PaymentHistoryTable({ payments, isLoading, studentId }: PaymentHistoryTableProps) {
  const generateReceiptPDF = useGenerateReceiptPDF();
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ReceiptIcon sx={{ height: 20, width: 20 }} />
          Payment History
        </CardTitle>
        <CardDescription>Recent payments and receipts</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Skeleton sx={{ height: 48, width: '100%' }} />
            <Skeleton sx={{ height: 48, width: '100%' }} />
          </Box>
        ) : !payments || payments.length === 0 ? (
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              No payment history found.
            </AlertDescription>
          </Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  {/* payment_date is payments.payment_date (@db.Date): a calendar
                      date, rendered verbatim. created_at is @db.Timestamptz, a
                      real instant, so the fallback stays in the viewer's own
                      local timezone. */}
                  <TableCell>
                    {payment.payment_date
                      ? formatCalendarDate(payment.payment_date)
                      : payment.created_at
                        ? format(new Date(payment.created_at), "MMM d, yyyy")
                        : "\u2014"}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box sx={{ fontWeight: 500 }}>{payment.invoices?.invoice_number || "\u2014"}</Box>
                      {payment.invoices?.notes && (
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {payment.invoices.notes}
                        </Box>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method || "\u2014"}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{payment.payment_reference || "\u2014"}</TableCell>
                  <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                    {formatStoredFeeMoney(payment.amount, payment.currency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={payment.status === "completed" ? "default" : "secondary"}>
                      {payment.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => generateReceiptPDF.mutate({ paymentId: payment.id, studentId })}
                      disabled={generateReceiptPDF.isPending || payment.status !== "completed"}
                    >
                      <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Receipt
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
