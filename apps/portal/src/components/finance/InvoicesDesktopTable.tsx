/**
 * Desktop table view for invoices.
 * Extracted from InvoicesTable.tsx for file size management.
 */

import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DescriptionIcon from "@mui/icons-material/Description";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Box } from "@mui/material";
import { INVOICE_STATUS } from "@/lib/constants/finance";
import { formatCurrency } from "@/lib/utils";
import { formatDbDate } from "@/lib/db-calendar-date";
import { deriveStoredFeeBalance } from "@/lib/fee-currency";
import { compareExactMoney } from "@/lib/exact-money";

export interface InvoiceDisplayRow {
  id: string;
  invoice_number: string;
  student_id: string;
  total_amount: string;
  paid_amount: string;
  currency: string | null;
  due_date?: string | null;
  status: string;
  students?: {
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  } | null;
}

interface InvoicesDesktopTableProps<T extends InvoiceDisplayRow> {
  invoices: T[];
  onDelete: (id: string) => void;
  onView: (id: string) => void;
  onDownload: (id: string) => void;
  onMpesaPayment: (invoice: T) => void;
  onStripePayment: (invoice: T) => void;
}

const getStatusBadge = (status: string) => {
  const variants: Record<
    string,
    "default" | "secondary" | "destructive" | "outline"
  > = {
    [INVOICE_STATUS.PAID]: "default",
    [INVOICE_STATUS.PARTIAL]: "secondary",
    [INVOICE_STATUS.PENDING]: "outline",
    [INVOICE_STATUS.OVERDUE]: "destructive",
    [INVOICE_STATUS.DRAFT]: "outline",
    [INVOICE_STATUS.CANCELLED]: "outline",
  };
  return <Badge variant={variants[status] ?? "outline"}>{status}</Badge>;
};

export function InvoicesDesktopTable<T extends InvoiceDisplayRow>({
  invoices,
  onDelete,
  onView,
  onDownload,
  onMpesaPayment,
  onStripePayment,
}: InvoicesDesktopTableProps<T>) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table role="table" aria-label="Invoices list">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Invoice #</TableHead>
            <TableHead scope="col">Student</TableHead>
            <TableHead scope="col">Total Amount</TableHead>
            <TableHead scope="col">Paid Amount</TableHead>
            <TableHead scope="col">Balance</TableHead>
            <TableHead scope="col">Due Date</TableHead>
            <TableHead scope="col">Status</TableHead>
            <TableHead scope="col" sx={{ textAlign: 'right' }}>
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices?.length > 0 ? (
            invoices.map((invoice) => {
              // The normalized field prevents settled rows from showing their
              // face value as due and re-enabling M-Pesa/Card payment actions.
              const balance = deriveStoredFeeBalance(
                invoice.total_amount,
                invoice.paid_amount,
              );
              const hasBalance =
                balance !== null &&
                compareExactMoney(balance, "0.00") === 1 &&
                invoice.status !== "paid" &&
                invoice.status !== "cancelled";
              const currency = invoice.currency ?? "KES";

              return (
                <TableRow key={invoice.id} data-testid="invoice-row">
                  <TableCell sx={{ fontWeight: 500 }}>
                    {invoice.invoice_number}
                  </TableCell>
                  <TableCell>
                    {invoice.students?.first_name} {invoice.students?.last_name}
                    <br />
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {invoice.students?.admission_number}
                    </Box>
                  </TableCell>
                  <TableCell>{formatCurrency(invoice.total_amount, currency)}</TableCell>
                  <TableCell>
                    {formatCurrency(invoice.paid_amount, currency)}
                  </TableCell>
                  <TableCell>
                    {balance === null
                      ? "Amount unavailable"
                      : formatCurrency(balance, currency)}
                  </TableCell>
                  <TableCell>
                    {invoice.due_date
                      ? formatDbDate(invoice.due_date, "PP")
                      : "-"}
                  </TableCell>
                  <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, flexWrap: 'wrap' }}>
                      {hasBalance && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onMpesaPayment(invoice)}
                            aria-label="Pay with M-Pesa"
                            data-testid="pay-with-mpesa-button"
                          >
                            <SmartphoneIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Pay with M-Pesa
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onStripePayment(invoice)}
                            aria-label="Pay with Card"
                            data-testid="pay-with-card-button"
                          >
                            <CreditCardIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Pay with Card
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View invoice"
                        onClick={() => onView(invoice.id)}
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Download invoice"
                        onClick={() => onDownload(invoice.id)}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(invoice.id)}
                        aria-label="Delete invoice"
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })
          ) : (
            <TableRow>
              <TableCell
                colSpan={8}
                sx={{ p: 0 }}
              >
                <EmptyState
                  icon={DescriptionIcon}
                  title="No invoices found"
                  description="No invoices match your search criteria."
                  sx={{ border: 'none' }}
                />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Box>
  );
}
