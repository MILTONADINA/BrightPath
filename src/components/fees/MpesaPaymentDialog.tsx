import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, CheckCircle2, Loader2 } from "lucide-react";
import { useInitiateMpesaPayment, usePaymentStatus } from "@/hooks/useMpesa";
import { Badge } from "@/components/ui/badge";
import { Invoice } from "@/types/common";

interface MpesaPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: number;
}

export function MpesaPaymentDialog({ open, onOpenChange, invoice, balance }: MpesaPaymentDialogProps) {
  const [formData, setFormData] = useState({
    phone_number: "",
    amount: balance?.toString() || ""
  });
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);

  const initiateMpesaMutation = useInitiateMpesaPayment();
  const { data: paymentStatus, isLoading: isCheckingStatus } = usePaymentStatus(lastPaymentId);

  const handleSubmit = async () => {
    // Format phone number to start with 254
    let phone = formData.phone_number.replace(/\s/g, "");
    if (phone.startsWith("0")) {
      phone = "254" + phone.substring(1);
    } else if (!phone.startsWith("254")) {
      phone = "254" + phone;
    }

    try {
      const result = await initiateMpesaMutation.mutateAsync({
        invoiceId: invoice.id,
        phoneNumber: phone,
        amount: parseFloat(formData.amount),
      });

      if (result?.paymentId) {
        setLastPaymentId(result.paymentId);
      } else if (result?.success === false) {
        // Error already shown by mutation
        return;
      }
    } catch (error) {
      // Error handled by mutation
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Payment initiation error:', error);
      });
    }
  };

  const handleClose = () => {
    setLastPaymentId(null);
    setFormData({ phone_number: "", amount: balance?.toString() || "" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>M-Pesa Payment</DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              "Waiting for payment confirmation..."
            ) : (
              "Pay your invoice using M-Pesa. You will receive an STK Push prompt on your phone."
            )}
          </DialogDescription>
        </DialogHeader>

        {lastPaymentId ? (
          <div className="space-y-4">
            <Alert>
              <Loader2 className="h-4 w-4 animate-spin" />
              <AlertDescription>
                {isCheckingStatus ? (
                  "Checking payment status..."
                ) : paymentStatus?.status === "completed" ? (
                  "Payment successful!"
                ) : paymentStatus?.status === "failed" ? (
                  "Payment failed. Please try again."
                ) : (
                  "Waiting for M-Pesa confirmation. Please complete the payment on your phone."
                )}
              </AlertDescription>
            </Alert>
            
            {paymentStatus && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Badge variant={
                    paymentStatus.status === "completed" ? "default" :
                    paymentStatus.status === "failed" ? "destructive" : "secondary"
                  }>
                    {paymentStatus.status}
                  </Badge>
                </div>
                {paymentStatus.transaction_ref && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Transaction:</span>
                    <span className="text-sm font-mono">{paymentStatus.transaction_ref}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Make sure your phone number is registered with M-Pesa. You will receive a prompt to enter your M-Pesa PIN.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="0712345678 or 254712345678"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (KES)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                />
              </div>
            </div>
          </>
        )}

        <DialogFooter>
          {lastPaymentId ? (
            <>
              <Button 
                variant="outline" 
                onClick={handleClose}
                disabled={isCheckingStatus}
              >
                Close
              </Button>
              {paymentStatus?.status === "completed" && (
                <Button onClick={handleClose}>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Done
                </Button>
              )}
              {paymentStatus?.status === "failed" && (
                <Button onClick={() => setLastPaymentId(null)}>
                  Try Again
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit} 
                disabled={initiateMpesaMutation.isPending}
              >
                {initiateMpesaMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send M-Pesa Prompt"
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
