import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { toast } from "sonner";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";
import { type BillingInvoiceLike, invoiceOutstandingOrNull } from "./billing-invoice-fields";

type CurrencyBillingInvoice = BillingInvoiceLike & {
  id: string;
  amount?: string;
  currency?: string | null;
};

interface MpesaSubscriptionPaymentDialogProps {
  invoice: CurrencyBillingInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MpesaSubscriptionPaymentDialog({
  invoice,
  open,
  onOpenChange,
}: MpesaSubscriptionPaymentDialogProps) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const balance = invoiceOutstandingOrNull(invoice);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (balance === null) return;
    setIsLoading(true);
    
    try {
      // Format phone number
      let phone = phoneNumber.replace(/\s/g, "");
      if (phone.startsWith("0")) {
        phone = "254" + phone.substring(1);
      } else if (!phone.startsWith("254")) {
        phone = "254" + phone;
      }

      // The edge function destructures snake_case keys (phone_number,
      // invoice_id) and derives the charge from the invoice server-side, so a
      // client-supplied amount is ignored. camelCase keys here would leave
      // phone_number/invoice_id undefined and always 400.
      const data = await invokeEdgeFunction<{ success: boolean; error?: string }>(
        'initiate-mpesa-payment',
        {
          invoice_id: invoice.id,
          phone_number: phone,
        }
      );

      if (data?.success) {
        toast.success("M-Pesa prompt sent! Check your phone.");
        setTimeout(() => onOpenChange(false), 2000);
      } else {
        throw new Error(data?.error || "Failed to initiate payment");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed");
    } finally {
      setIsLoading(false);
    }
  };

  if (!invoice) return null;

  const formattedBalance = formatSubscriptionMoney(balance, invoice.currency);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SmartphoneIcon sx={{ height: 20, width: 20 }} />
            Pay with M-Pesa
          </DialogTitle>
          <DialogDescription>
            You will receive an STK Push prompt on your phone
          </DialogDescription>
        </DialogHeader>

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <InfoIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Make sure your phone is registered with M-Pesa and ready to receive the payment prompt.
            </AlertDescription>
          </Alert>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Invoice</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {invoice.invoice_number} - Due {invoice.due_date ? formatDbDate(invoice.due_date, "MMM d, yyyy") : "N/A"}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Amount to Pay</Label>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formattedBalance}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="phone">M-Pesa Phone Number *</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="254712345678"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              required
            />
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Enter phone number in format: 254XXXXXXXXX
            </Box>
          </Box>

          <Box sx={{ bgcolor: 'grey.100', p: 2, borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="h4" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>How it works:</Box>
            <Box component="ol" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'decimal', listStylePosition: 'inside' }}>
              <li>Click "Send STK Push" below</li>
              <li>Check your phone for M-Pesa prompt</li>
              <li>Enter your M-Pesa PIN to confirm</li>
              <li>Wait for confirmation message</li>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || balance === null} title={balance === null ? "Invoice amount is unavailable" : undefined}>
              {isLoading ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Processing...
                </>
              ) : (
                <>
                  <SmartphoneIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Send STK Push
                </>
              )}
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
