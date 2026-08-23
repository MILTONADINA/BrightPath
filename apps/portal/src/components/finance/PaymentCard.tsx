import { Card } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Box } from "@mui/material";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";

interface PaymentCardProps {
  payment: {
    id: string;
    amount: number;
    currency?: string;
    method: string;
    payment_date?: string;
    created_at?: string;
    idempotency_key?: string | null;
    invoices?: {
      invoice_number?: string;
      students?: {
        admission_number?: string;
        profiles?: {
          full_name?: string | null;
        } | null;
      } | null;
    } | null;
  };
  onView?: (id: string) => void;
  onDownload?: (id: string) => void;
}

export function PaymentCard({ payment, onView, onDownload }: PaymentCardProps) {
  const studentName = payment.invoices?.students?.profiles?.full_name;
  const admissionNumber = payment.invoices?.students?.admission_number;
  const invoiceNumber = payment.invoices?.invoice_number;

  return (
    <Card sx={{ p: { sm: 2.5 }, transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.25rem' }, color: 'primary.main' }}>
              {formatStoredFeeMoney(payment.amount, payment.currency)}
            </Box>
            {invoiceNumber && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                Invoice: {invoiceNumber}
              </Box>
            )}
          </Box>
          <Badge variant="outline" sx={{ flexShrink: 0 }}>
            {payment.method}
          </Badge>
        </Box>

        {/* Student Info */}
        {studentName && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box component="p" sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>{studentName}</Box>
            {admissionNumber && (
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                #{admissionNumber}
              </Box>
            )}
          </Box>
        )}

        {/* Payment Date */}
        {(payment.payment_date || payment.created_at) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, flexShrink: 0 }} />
            <span>{payment.payment_date
              ? formatDbDate(payment.payment_date, "PP")
              : format(new Date(payment.created_at!), "PP")}</span>
          </Box>
        )}

        {/* Reference */}
        {payment.idempotency_key && (
          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
            Ref: {payment.idempotency_key}
          </Box>
        )}

        {/* Actions */}
        <Box sx={{ display: 'flex', gap: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
          {onView && (
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1 }}
              onClick={() => onView(payment.id)}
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
              onClick={() => onDownload(payment.id)}
            >
              <DownloadIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Download</Box>
            </Button>
          )}
        </Box>
      </Box>
    </Card>
  );
}
