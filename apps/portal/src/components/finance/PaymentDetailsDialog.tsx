/**
 * Payment Details Dialog
 * Extracted from PaymentsTable.tsx for file size compliance
 */

import DownloadIcon from "@mui/icons-material/Download";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import type { Payment } from "@/hooks/useFees";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatStoredFeeMoney } from "@/lib/fee-currency";

interface PaymentDetailsDialogProps {
  payment: Payment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDownloadReceipt: (paymentId: string) => void;
}

export function PaymentDetailsDialog({
  payment,
  open,
  onOpenChange,
  onDownloadReceipt,
}: PaymentDetailsDialogProps) {
  if (!payment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Payment Details</DialogTitle>
          <DialogDescription>
            View payment information and download receipt
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Payment Amount
              </Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                {formatStoredFeeMoney(payment.amount, payment.currency)}
              </Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Payment Method
              </Box>
              <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                {payment.payment_method || (payment as Record<string, unknown>).method || "N/A"}
              </Box>
            </div>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Payment Date
              </Box>
              <Box component="p" sx={{ fontSize: '1rem' }}>
                {payment.payment_date
                  ? formatDbDate(payment.payment_date, "PP")
                  : payment.created_at
                  ? format(new Date(payment.created_at), "PPp")
                  : "-"}
              </Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Status
              </Box>
              <Badge variant="outline">
                {payment.status || "Completed"}
              </Badge>
            </div>
          </Box>
          {payment.invoices?.invoice_number && (
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Invoice Number
              </Box>
              <Box component="p" sx={{ fontSize: '1rem', fontWeight: 500 }}>
                {payment.invoices.invoice_number}
              </Box>
            </div>
          )}
          {payment.invoices?.students?.profiles?.full_name && (
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Student
              </Box>
              <Box component="p" sx={{ fontSize: '1rem' }}>
                {payment.invoices.students.profiles.full_name}
                {payment.invoices.students.admission_number && (
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', ml: 1 }}>
                    (#{payment.invoices.students.admission_number})
                  </Box>
                )}
              </Box>
            </div>
          )}
          {(payment.payment_reference || payment.idempotency_key) && (
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Transaction Reference
              </Box>
              <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'grey.100', p: 1, borderRadius: 1 }}>
                {payment.payment_reference || payment.idempotency_key}
              </Box>
            </div>
          )}
          <Box sx={{ display: 'flex', gap: 1, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Button onClick={() => onDownloadReceipt(payment.id)} sx={{ flex: 1 }}>
              <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Download Receipt
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
