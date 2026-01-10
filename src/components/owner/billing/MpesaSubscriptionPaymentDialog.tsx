import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { BillingInvoice } from "@/types/common";

interface MpesaSubscriptionPaymentDialogProps {
  invoice: BillingInvoice;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      // Format phone number
      let phone = phoneNumber.replace(/\s/g, "");
      if (phone.startsWith("0")) {
        phone = "254" + phone.substring(1);
      } else if (!phone.startsWith("254")) {
        phone = "254" + phone;
      }

      const data = await invokeEdgeFunction<{ success: boolean; error?: string }>(
        'initiate-mpesa-payment',
        {
          invoiceId: invoice.id,
          phoneNumber: phone,
          amount: balance,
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

  const balance = invoice.total_amount - (invoice.paid_amount || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SmartphoneIcon className="h-5 w-5" />
            Pay with M-Pesa
          </DialogTitle>
          <DialogDescription>
            You will receive an STK Push prompt on your phone
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert>
            <InfoIcon className="h-4 w-4" />
            <AlertDescription>
              Make sure your phone is registered with M-Pesa and ready to receive the payment prompt.
            </AlertDescription>
          </Alert>
          <div className="space-y-2">
            <Label>Invoice</Label>
            <p className="text-sm text-muted-foreground">
              {invoice.invoice_number} - Due {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "N/A"}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Amount to Pay</Label>
            <p className="text-2xl font-bold">
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
              }).format(balance)}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">M-Pesa Phone Number *</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="254712345678"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              required
            />
            <p className="text-sm text-muted-foreground">
              Enter phone number in format: 254XXXXXXXXX
            </p>
          </div>

          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium text-sm">How it works:</h4>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Click "Send STK Push" below</li>
              <li>Check your phone for M-Pesa prompt</li>
              <li>Enter your M-Pesa PIN to confirm</li>
              <li>Wait for confirmation message</li>
            </ol>
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <SmartphoneIcon className="mr-2 h-4 w-4" />
                  Send STK Push
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
