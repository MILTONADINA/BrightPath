/**
 * Invoice Desktop Table Row
 * Single row in the desktop invoices table with payment actions
 */

import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { INVOICE_STATUS } from "@/lib/constants/finance";
import { formatCurrency } from "@/lib/utils";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney, subtractExactMoney } from "@/lib/exact-money";

interface InvoiceDesktopRowProps {
  invoice: {
    id: string;
    invoice_number: string;
    student_id: string;
    total_amount: string;
    amount_paid: string | null;
    currency: string | null;
    status: string;
    due_date: string | null;
    students?: { first_name?: string; last_name?: string; admission_number?: string };
  };
  onView: (id: string) => void;
  onDelete: (id: string) => void;
  onDownload: (id: string) => void;
  onMpesaPayment?: () => void;
  onStripePayment?: () => void;
}

export function InvoiceDesktopRow({ invoice, onView, onDelete, onDownload, onMpesaPayment, onStripePayment }: InvoiceDesktopRowProps) {
  const balance = subtractExactMoney(invoice.total_amount, invoice.amount_paid || "0.00") ?? "0.00";
  const hasBalance = compareExactMoney(balance, "0.00") === 1 && invoice.status !== "paid" && invoice.status !== "cancelled";
  const currency = invoice.currency ?? "KES";

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      [INVOICE_STATUS.PAID]: "default",
      [INVOICE_STATUS.PARTIAL]: "secondary",
      [INVOICE_STATUS.PENDING]: "outline",
      [INVOICE_STATUS.OVERDUE]: "destructive",
      [INVOICE_STATUS.DRAFT]: "outline",
      [INVOICE_STATUS.CANCELLED]: "outline",
    };
    return <Badge variant={variants[status] ?? "outline"}>{status}</Badge>;
  };

  return (
    <TableRow data-testid="invoice-row">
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
        {formatCurrency(invoice.amount_paid || 0, currency)}
      </TableCell>
      <TableCell>
        {formatCurrency(balance, currency)}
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
                onClick={onMpesaPayment}
                aria-label="Pay with M-Pesa"
                data-testid="pay-with-mpesa-button"
              >
                <SmartphoneIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Pay with M-Pesa
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onStripePayment}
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
}
