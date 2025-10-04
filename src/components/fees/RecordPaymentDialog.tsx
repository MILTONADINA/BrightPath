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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRecordPayment } from "@/hooks/useFees";
import { Invoice } from "@/types/common";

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
    method: "airtel_money" | "bank_transfer" | "card" | "cash" | "mpesa" | "mtn_momo";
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
      method: formData.method,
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

            <div className="space-y-2">
              <Label htmlFor="method">Payment Method *</Label>
              <Select
                value={formData.method}
                onValueChange={(value: "airtel_money" | "bank_transfer" | "card" | "cash" | "mpesa" | "mtn_momo") =>
                  setFormData({ ...formData, method: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="mpesa">M-Pesa (Manual)</SelectItem>
                  <SelectItem value="mtn_momo">MTN MoMo</SelectItem>
                  <SelectItem value="airtel_money">Airtel Money</SelectItem>
                </SelectContent>
              </Select>
            </div>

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
