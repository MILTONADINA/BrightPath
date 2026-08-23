import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAYMENT_METHODS } from "@/lib/constants/finance";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";

type CurrencyBillingInvoice = BillingInvoice & { currency?: string | null };

interface RecordPaymentDialogProps {
  invoice: CurrencyBillingInvoice;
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

    recordPayment.mutate(
      {
        invoiceId: invoice.id,
        amount: formData.amount,
        method: formData.paymentMethod,
        transactionId: formData.transactionRef || formData.paymentReference,
      },
      {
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
      }
    );
  };

  if (!invoice) return null;

  const balance = invoice.total_amount - (invoice.paid_amount || 0);
  const formattedBalance = formatSubscriptionMoney(balance, invoice.currency);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Invoice</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {invoice.invoice_number} - Due{" "}
              {invoice.due_date
                ? formatDbDate(invoice.due_date, "MMM d, yyyy")
                : "N/A"}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Balance Due</Label>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
              {formattedBalance}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                {PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method.value} value={method.value}>
                    {method.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="transaction-ref">Transaction Reference</Label>
            <Input
              id="transaction-ref"
              value={formData.transactionRef}
              onChange={(e) =>
                setFormData({ ...formData, transactionRef: e.target.value })
              }
              placeholder="Optional external reference"
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              placeholder="Additional payment details..."
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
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
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
