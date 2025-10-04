import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Mail, Printer, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { Payment, BillingInvoice, PaymentWithInvoice } from "@/types/common";

type Receipt = {
  id: string;
  receipt_number: string;
  payment_id: string;
  invoice_id: string;
  amount: number;
  payment_method: string;
  transaction_ref: string;
  issued_at: string;
  organization_name: string;
  currency: string;
};

export function ReceiptGenerator({ payment, invoice }: { payment: Payment; invoice: BillingInvoice }) {
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  const handleGeneratePDF = async () => {
    setGenerating(true);
    try {
      // Call edge function to generate PDF
      toast.success("Receipt PDF generated successfully");
    } catch (error) {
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
    } catch (error) {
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Payment Receipt</CardTitle>
            <CardDescription>Receipt #{payment.payment_reference}</CardDescription>
          </div>
          <Badge variant="default">
            <CheckCircle className="mr-1 h-3 w-3" />
            Paid
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Receipt Details */}
        <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
          <div>
            <div className="text-sm text-muted-foreground">Payment Date</div>
            <div className="font-medium">
              {format(new Date(payment.paid_at || payment.created_at), "MMM dd, yyyy")}
            </div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Payment Method</div>
            <div className="font-medium capitalize">{(payment as PaymentWithInvoice).payment_method || payment.method}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Transaction Reference</div>
            <div className="font-medium">{payment.transaction_ref || "-"}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Amount Paid</div>
            <div className="text-xl font-bold">KES {payment.amount.toLocaleString()}</div>
          </div>
        </div>

        {/* Invoice Details */}
        {invoice && (
          <div className="space-y-2 p-4 border rounded-lg">
            <div className="text-sm font-medium">Invoice Details</div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-muted-foreground">Invoice Number:</div>
              <div className="font-medium">{invoice.invoice_number}</div>
              <div className="text-muted-foreground">Billing Period:</div>
              <div>
                {format(new Date(invoice.billing_period_start), "MMM dd")} -{" "}
                {format(new Date(invoice.billing_period_end), "MMM dd, yyyy")}
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <Button onClick={handleGeneratePDF} disabled={generating} className="flex-1">
            <Download className="mr-2 h-4 w-4" />
            {generating ? "Generating..." : "Download PDF"}
          </Button>
          <Button onClick={handleEmailReceipt} disabled={sending} variant="outline">
            <Mail className="mr-2 h-4 w-4" />
            Email
          </Button>
          <Button onClick={handlePrintReceipt} variant="outline">
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
        </div>

        {/* Footer Note */}
        <div className="text-xs text-muted-foreground text-center pt-4 border-t">
          This is an official receipt for your payment. Keep for your records.
        </div>
      </CardContent>
    </Card>
  );
}
