import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { format } from "date-fns";
import { BillingInvoice } from "@/types/common";

interface RecordPaymentDialogProps {
  invoice: BillingInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordPaymentDialog({
  invoice,
  open,
  onOpenChange,
}: RecordPaymentDialogProps) {
  const { recordPayment } = useSubscriptionBilling();
  const [formData, setFormData] = useState({
    amount: invoice ? invoice.total_amount - (invoice.paid_amount || 0) : 0,
    paymentMethod: "bank_transfer",
    paymentReference: "",
    transactionRef: "",
    notes: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    recordPayment.mutate({
      invoiceId: invoice.id,
      amount: formData.amount,
      paymentMethod: formData.paymentMethod,
      paymentReference: formData.paymentReference,
      transactionRef: formData.transactionRef,
    }, {
      onSuccess: () => {
        onOpenChange(false);
        setFormData({
          amount: 0,
          paymentMethod: "bank_transfer",
          paymentReference: "",
          transactionRef: "",
          notes: "",
        });
      },
    });
  };

  if (!invoice) return null;

  const balance = invoice.total_amount - (invoice.paid_amount || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Invoice</Label>
            <p className="text-sm text-muted-foreground">
              {invoice.invoice_number} - Due {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "N/A"}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Balance Due</Label>
            <p className="text-lg font-bold">
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
              }).format(balance)}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Payment Amount *</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: parseFloat(e.target.value) })
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-method">Payment Method *</Label>
            <Select
              value={formData.paymentMethod}
              onValueChange={(value) =>
                setFormData({ ...formData, paymentMethod: value })
              }
            >
              <SelectTrigger id="payment-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mpesa">M-Pesa</SelectItem>
                <SelectItem value="mtn_momo">MTN MoMo</SelectItem>
                <SelectItem value="airtel_money">Airtel Money</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-reference">Payment Reference *</Label>
            <Input
              id="payment-reference"
              value={formData.paymentReference}
              onChange={(e) =>
                setFormData({ ...formData, paymentReference: e.target.value })
              }
              placeholder="e.g., Transaction ID, Cheque number"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="transaction-ref">Transaction Reference</Label>
            <Input
              id="transaction-ref"
              value={formData.transactionRef}
              onChange={(e) =>
                setFormData({ ...formData, transactionRef: e.target.value })
              }
              placeholder="Optional external reference"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              placeholder="Additional payment details..."
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={recordPayment.isPending}>
              {recordPayment.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
