import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { AlertCircle, Upload, CheckCircle, XCircle } from "lucide-react";
import type { PaymentMethod, PaymentStatus, PaymentInsert, ReceiptInsert } from "@/types/supabase-helpers";

const manualPaymentSchema = z.object({
  receipt_number: z.string().min(3, "Receipt number must be at least 3 characters"),
  receipt_type: z.enum(["mpesa", "mtn_momo", "airtel_money", "bank_transfer", "card", "cash"]),
  amount: z.number().min(1, "Amount must be greater than 0"),
  payer_name: z.string().min(2, "Payer name is required"),
  payer_phone: z.string().optional(),
  payer_account: z.string().optional(),
  bank_name: z.string().optional(),
  branch_name: z.string().optional(),
  transaction_date: z.string(),
  verification_notes: z.string().optional(),
});

type ManualPaymentForm = z.infer<typeof manualPaymentSchema>;

interface ManualPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  outstandingAmount: number;
}

export function ManualPaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  outstandingAmount,
}: ManualPaymentDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [receiptImage, setReceiptImage] = useState<File | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'checking' | 'valid' | 'duplicate' | null>(null);

  const form = useForm<ManualPaymentForm>({
    resolver: zodResolver(manualPaymentSchema),
    defaultValues: {
      receipt_type: "bank_transfer",
      amount: outstandingAmount,
      transaction_date: new Date().toISOString().split('T')[0],
    },
  });

  // Verify receipt number uniqueness
  const verifyReceipt = async (receiptNumber: string) => {
    if (!receiptNumber || receiptNumber.length < 3) return;

    setVerificationStatus('checking');
    const { data, error } = await supabase.rpc('verify_receipt_uniqueness', {
      p_receipt_number: receiptNumber,
    });

    if (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Receipt verification error:", error);
      setVerificationStatus(null);
      return;
    }

    setVerificationStatus(data ? 'valid' : 'duplicate');
  };

  const createPaymentMutation = useMutation({
    mutationFn: async (data: ManualPaymentForm) => {
      // Create payment record
      const paymentPayload: PaymentInsert = {
        invoice_id: invoiceId,
        amount: data.amount,
        method: data.receipt_type as PaymentMethod,
        provider: data.bank_name || 'manual',
        phone_number: data.payer_phone || null,
        status: 'completed' as PaymentStatus,
        payment_reference: `MANUAL-${data.receipt_number}`,
        paid_at: data.transaction_date,
      };

      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert(paymentPayload)
        .select()
        .single();

      if (paymentError) throw paymentError;

      // Create receipt record
      const receiptPayload: ReceiptInsert = {
        receipt_number: data.receipt_number,
        payment_id: payment.id,
        amount: data.amount,
        issued_to: data.payer_name,
        issued_by: profile?.id || null,
        issued_at: new Date().toISOString(),
      };

      const { error: receiptError } = await supabase
        .from("receipts")
        .insert([receiptPayload as any]);

      if (receiptError) throw receiptError;

      // Update invoice
      const { data: invoice } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("id", invoiceId)
        .single();

      if (invoice) {
        const newPaidAmount = (invoice.paid_amount || 0) + data.amount;
        let newStatus: 'paid' | 'partial' | 'pending' = 'pending';

        if (newPaidAmount >= invoice.total_amount) {
          newStatus = 'paid';
        } else if (newPaidAmount > 0) {
          newStatus = 'partial';
        }

        await supabase
          .from("invoices")
          .update({
            paid_amount: newPaidAmount,
            status: newStatus,
          } as Record<string, unknown>)
          .eq("id", invoiceId);
      }

      return payment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Payment recorded successfully. Pending verification.");
      onOpenChange(false);
      form.reset();
      setReceiptImage(null);
      setVerificationStatus(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to record payment: ${error.message}`);
    },
  });

  const onSubmit = (data: ManualPaymentForm) => {
    if (verificationStatus === 'duplicate') {
      toast.error("This receipt number has already been used");
      return;
    }
    createPaymentMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record Manual Payment</DialogTitle>
        </DialogHeader>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Recording payment for Invoice <strong>{invoiceNumber}</strong>. Outstanding amount: <strong>KES {outstandingAmount.toLocaleString()}</strong>
          </AlertDescription>
        </Alert>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="receipt_type">Payment Method *</Label>
              <Select
                value={form.watch("receipt_type")}
                onValueChange={(value) => form.setValue("receipt_type", value as ManualPaymentForm["receipt_type"])}
              >
                <SelectTrigger>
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
              <Label htmlFor="amount">Amount (KES) *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                {...form.register("amount", { valueAsNumber: true })}
              />
              {form.formState.errors.amount && (
                <p className="text-sm text-destructive">{form.formState.errors.amount.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="receipt_number">Receipt/Reference Number *</Label>
            <div className="flex gap-2">
              <Input
                id="receipt_number"
                {...form.register("receipt_number")}
                onBlur={(e) => verifyReceipt(e.target.value)}
              />
              {verificationStatus === 'checking' && (
                <Badge variant="outline">Checking...</Badge>
              )}
              {verificationStatus === 'valid' && (
                <Badge variant="default" className="gap-1">
                  <CheckCircle className="h-3 w-3" />
                  Valid
                </Badge>
              )}
              {verificationStatus === 'duplicate' && (
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="h-3 w-3" />
                  Duplicate
                </Badge>
              )}
            </div>
            {form.formState.errors.receipt_number && (
              <p className="text-sm text-destructive">{form.formState.errors.receipt_number.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="payer_name">Payer Name *</Label>
              <Input id="payer_name" {...form.register("payer_name")} />
              {form.formState.errors.payer_name && (
                <p className="text-sm text-destructive">{form.formState.errors.payer_name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="transaction_date">Transaction Date *</Label>
              <Input
                id="transaction_date"
                type="date"
                {...form.register("transaction_date")}
              />
            </div>
          </div>

          {form.watch("receipt_type") === "bank_transfer" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="bank_name">Bank Name</Label>
                <Input id="bank_name" {...form.register("bank_name")} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="payer_account">Account Number</Label>
                <Input id="payer_account" {...form.register("payer_account")} />
              </div>
            </div>
          )}

          {(form.watch("receipt_type") === "mpesa" ||
            form.watch("receipt_type") === "mtn_momo" ||
            form.watch("receipt_type") === "airtel_money") && (
            <div className="space-y-2">
              <Label htmlFor="payer_phone">Mobile Number</Label>
              <Input id="payer_phone" {...form.register("payer_phone")} placeholder="+254..." />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="verification_notes">Notes (Optional)</Label>
            <Textarea
              id="verification_notes"
              {...form.register("verification_notes")}
              placeholder="Add any additional verification notes..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="receipt_image">Upload Receipt Image (Optional)</Label>
            <div className="border-2 border-dashed rounded-lg p-4 text-center">
              <Input
                id="receipt_image"
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceiptImage(e.target.files?.[0] || null)}
                className="hidden"
              />
              <label htmlFor="receipt_image" className="cursor-pointer">
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {receiptImage ? receiptImage.name : "Click to upload receipt image or PDF"}
                </p>
              </label>
            </div>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This payment will be recorded immediately and the invoice status will be updated.
            </AlertDescription>
          </Alert>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPaymentMutation.isPending || verificationStatus === 'duplicate'}>
              {createPaymentMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
