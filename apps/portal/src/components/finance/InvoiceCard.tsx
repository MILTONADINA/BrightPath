import { Card } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { INVOICE_STATUS } from "@/lib/constants/finance";
import { formatCurrency } from "@/lib/utils";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from "@/lib/exact-money";

interface InvoiceCardProps {
  invoice: {
    id: string;
    invoice_number: string | null;
    total_amount: string;
    paid_amount: string | null;
    balance: string;
    currency: string | null;
    due_date?: string;
    status: string;
    students?: {
      admission_number?: string;
      first_name?: string | null;
      last_name?: string | null;
    } | null;
  };
  onView?: (id: string) => void;
  onDelete?: (id: string) => void;
  onDownload?: (id: string) => void;
  onMpesaPayment?: () => void;
  onStripePayment?: () => void;
}

export function InvoiceCard({
  invoice,
  onView,
  onDelete,
  onDownload,
  onMpesaPayment,
  onStripePayment,
}: InvoiceCardProps) {
  const hasBalance = compareExactMoney(invoice.balance, "0.00") === 1 && invoice.status !== "paid" && invoice.status !== "cancelled";
  // GET /finance/invoices projects the student row directly. It does not
  // include a nested profile, so derive the label from the actual wire shape.
  const studentName = [
    invoice.students?.first_name,
    invoice.students?.last_name,
  ].filter(Boolean).join(" ");
  const admissionNumber = invoice.students?.admission_number;
  // Defaults do not repair historical nulls; keeping the fallback here avoids
  // emitting an invalid ISO code while preserving every currency the API sends.
  const currency = invoice.currency ?? "KES";

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      [INVOICE_STATUS.PAID]: "default",
      [INVOICE_STATUS.PARTIAL]: "secondary",
      [INVOICE_STATUS.PENDING]: "outline",
      [INVOICE_STATUS.OVERDUE]: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  return (
    <Card sx={{ p: { sm: 2.5 }, transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' } }}>
              {invoice.invoice_number}
            </Box>
            <Box component="p" sx={{ fontSize: { sm: '1.25rem' }, fontWeight: 700, color: 'primary.main', mt: 0.5 }}>
              {formatCurrency(invoice.total_amount, currency)}
            </Box>
          </Box>
          {getStatusBadge(invoice.status)}
        </Box>

        {/* Student Info */}
        {(studentName || admissionNumber) && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {studentName && (
              <Box component="p" sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>{studentName}</Box>
            )}
            {admissionNumber && (
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                #{admissionNumber}
              </Box>
            )}
          </Box>
        )}

        {/* Payment Details */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Paid:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {formatCurrency(invoice.paid_amount ?? 0, currency)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Balance:</Box>
            <Box
              component="span"
              sx={{ fontWeight: 500, color: compareExactMoney(invoice.balance, "0.00") === 1 ? 'error.main' : 'success.main' }}
            >
              {formatCurrency(invoice.balance, currency)}
            </Box>
          </Box>
        </Box>

        {/* Due Date */}
        {invoice.due_date && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, flexShrink: 0 }} />
            <Box component="span">Due: {formatDbDate(invoice.due_date, "PP")}</Box>
          </Box>
        )}

        {/* Payment Actions */}
        {hasBalance && (onMpesaPayment || onStripePayment) && (
          <Box sx={{ display: 'flex', gap: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            {onMpesaPayment && (
              <Button
                size="sm"
                sx={{ flex: 1 }}
                onClick={onMpesaPayment}
              >
                <SmartphoneIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Pay with M-Pesa</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>M-Pesa</Box>
              </Button>
            )}
            {onStripePayment && (
              <Button
                size="sm"
                variant="outline"
                sx={{ flex: 1 }}
                onClick={onStripePayment}
              >
                <CreditCardIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Pay with Card</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Card</Box>
              </Button>
            )}
          </Box>
        )}

        {/* Actions */}
        <Box sx={{ display: 'flex', gap: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
          {onView && (
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1 }}
              onClick={() => onView(invoice.id)}
            >
              <VisibilityIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>View</Box>
            </Button>
          )}
          {onDownload && (
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1 }}
              onClick={() => onDownload(invoice.id)}
            >
              <DownloadIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Download</Box>
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onDelete(invoice.id)}
            >
              <DeleteIcon sx={{ height: 16, width: 16 }} />
            </Button>
          )}
        </Box>
      </Box>
    </Card>
  );
}
