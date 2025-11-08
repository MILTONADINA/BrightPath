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
import { useRecordPayment } from "@/hooks/useFees";
import { Invoice } from "@/types/common";
import { PaymentMethodSelector, PaymentMethod } from "./PaymentMethodSelector";
import type { PaymentMethod as DbPaymentMethod } from "@/types/supabase-helpers";

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: number;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoice,
  balance,
}: RecordPaymentDialogProps) {
  const recordPaymentMutation = useRecordPayment();

  const [formData, setFormData] = useState<{
    amount: number;
    method: PaymentMethod;
    payment_reference: string;
  }>({
    amount: balance,
    method: "cash",
    payment_reference: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const paymentRef = formData.payment_reference || `PAY-${Date.now()}`;

    await recordPaymentMutation.mutateAsync({
      invoice_id: invoice.id,
      amount: formData.amount,
      method: formData.method as DbPaymentMethod,
      payment_reference: paymentRef,
      status: "completed",
      paid_at: new Date().toISOString(),
    });

    onOpenChange(false);
    setFormData({
      amount: balance,
      method: "cash",
      payment_reference: "",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record a manual payment for this invoice
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (KES) *</Label>
              <Input
                id="amount"
                type="number"
                min="0"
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

            <PaymentMethodSelector
              value={formData.method}
              onValueChange={(value) => setFormData({ ...formData, method: value })}
              includeManualMethods={true}
            />

            <div className="space-y-2">
              <Label htmlFor="payment_reference">Payment Reference</Label>
              <Input
                id="payment_reference"
                placeholder="e.g., Cheque #12345, M-Pesa code, etc."
                value={formData.payment_reference}
                onChange={(e) =>
                  setFormData({ ...formData, payment_reference: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={recordPaymentMutation.isPending}>
              {recordPaymentMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
