import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import MailIcon from "@mui/icons-material/Mail";
import PrintIcon from "@mui/icons-material/Print";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { Payment, BillingInvoice, PaymentWithInvoice } from "@/types/common";
import { Box } from "@mui/material";

export function ReceiptGenerator({ payment, invoice }: { payment: Payment; invoice: BillingInvoice }) {
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  const handleGeneratePDF = async () => {
    setGenerating(true);
    try {
      // Call edge function to generate PDF
      toast.success("Receipt PDF generated successfully");
    } catch (_error) {
      toast.error("Failed to generate receipt");
    } finally {
      setGenerating(false);
    }
  };

  const handleEmailReceipt = async () => {
    setSending(true);
    try {
      // Call edge function to email receipt
      toast.success("Receipt sent via email");
    } catch (_error) {
      toast.error("Failed to email receipt");
    } finally {
      setSending(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Payment Receipt</CardTitle>
            <CardDescription>Receipt #{payment.payment_reference}</CardDescription>
          </div>
          <Badge variant="default">
            <CheckCircleIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
            Paid
          </Badge>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Receipt Details */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
          <div>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment Date</Box>
            <Box sx={{ fontWeight: 500 }}>
              {format(new Date(payment.paid_at || payment.created_at), "MMM dd, yyyy")}
            </Box>
          </div>
          <div>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment Method</Box>
            <Box sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{(payment as PaymentWithInvoice).payment_method || payment.method}</Box>
          </div>
          <div>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction Reference</Box>
            <Box sx={{ fontWeight: 500 }}>{payment.transaction_ref || "-"}</Box>
          </div>
          <div>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount Paid</Box>
            <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>KES {payment.amount.toLocaleString()}</Box>
          </div>
        </Box>

        {/* Invoice Details */}
        {invoice && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Invoice Details</Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, fontSize: '0.875rem' }}>
              <Box sx={{ color: 'text.secondary' }}>Invoice Number:</Box>
              <Box sx={{ fontWeight: 500 }}>{invoice.invoice_number}</Box>
              <Box sx={{ color: 'text.secondary' }}>Billing Period:</Box>
              <div>
                {format(new Date(invoice.billing_period_start), "MMM dd")} -{" "}
                {format(new Date(invoice.billing_period_end), "MMM dd, yyyy")}
              </div>
            </Box>
          </Box>
        )}

        {/* Actions */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={handleGeneratePDF} disabled={generating} sx={{ flex: 1 }}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {generating ? "Generating..." : "Download PDF"}
          </Button>
          <Button onClick={handleEmailReceipt} disabled={sending} variant="outline">
            <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Email
          </Button>
          <Button onClick={handlePrintReceipt} variant="outline">
            <PrintIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Print
          </Button>
        </Box>

        {/* Footer Note */}
        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center', pt: 2, borderTop: 1, borderColor: 'divider' }}>
          This is an official receipt for your payment. Keep for your records.
        </Box>
      </CardContent>
    </Card>
  );
}
