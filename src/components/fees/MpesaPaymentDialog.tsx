import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useInitiateMpesaPayment } from "@/hooks/useFees";
import { Smartphone, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface MpesaPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: any;
  balance: number;
}

export function MpesaPaymentDialog({
  open,
  onOpenChange,
  invoice,
  balance,
}: MpesaPaymentDialogProps) {
  const initiateMpesaMutation = useInitiateMpesaPayment();

  const [formData, setFormData] = useState({
    phone_number: invoice?.students?.guardian_phone || "",
    amount: balance,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Format phone number (remove spaces, add country code if needed)
    let phoneNumber = formData.phone_number.replace(/\s/g, "");
    if (phoneNumber.startsWith("0")) {
      phoneNumber = "254" + phoneNumber.substring(1);
    }
    if (!phoneNumber.startsWith("254")) {
      phoneNumber = "254" + phoneNumber;
    }

    await initiateMpesaMutation.mutateAsync({
      invoiceId: invoice.id,
      phoneNumber,
      amount: formData.amount,
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            <DialogTitle>M-Pesa Payment (STK Push)</DialogTitle>
          </div>
          <DialogDescription>
            Send an M-Pesa payment request directly to the guardian's phone
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>How it works</AlertTitle>
              <AlertDescription className="text-xs">
                1. Enter the phone number and amount
                <br />
                2. We send an STK Push prompt to the phone
                <br />
                3. The guardian enters their M-Pesa PIN
                <br />
                4. Payment is automatically recorded when successful
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="phone_number">M-Pesa Phone Number *</Label>
              <Input
                id="phone_number"
                type="tel"
                placeholder="0712345678 or 254712345678"
                value={formData.phone_number}
                onChange={(e) =>
                  setFormData({ ...formData, phone_number: e.target.value })
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Kenyan M-Pesa number (Safaricom)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount (KES) *</Label>
              <Input
                id="amount"
                type="number"
                min="1"
                max={balance}
                step="0.01"
                value={formData.amount}
                onChange={(e) =>
                  setFormData({ ...formData, amount: parseFloat(e.target.value) })
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Balance due: KES {balance.toLocaleString()}
              </p>
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                The guardian will receive a payment prompt on their phone. They have 60 seconds
                to complete the transaction.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={initiateMpesaMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {initiateMpesaMutation.isPending ? "Sending..." : "Send M-Pesa Prompt"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
