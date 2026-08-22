import { useEffect, useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import UploadIcon from "@mui/icons-material/Upload";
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
import { useQueryClient } from "@tanstack/react-query";
import { verifyReceiptUniquenessViaBackend } from "@/lib/api/financial";
import { formatStoredFeeMoney, resolveStoredFeeCurrency } from "@/lib/fee-currency";
import { useAuth } from "@/contexts/AuthContext";
import { useRecordPayment } from "@/hooks/useFees";
import { Box } from "@mui/material";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
const manualPaymentSchema = z.object({
  receipt_number: z.string().min(3, "Receipt number must be at least 3 characters"),
  receipt_type: z.enum(["mpesa", "mtn_momo", "airtel_money", "bank_transfer", "card", "cash"]),
  amount: z.number().min(1, "Amount must be greater than 0"),
  payer_name: z.string().min(2, "Payer name is required"),
  payer_phone: z.string().optional(), payer_account: z.string().optional(),
  bank_name: z.string().optional(), branch_name: z.string().optional(),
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
  studentId?: string;
  currency?: string | null; // INV-MONEY-001: the unit comes from the invoice row; never a UI default.
}
export function ManualPaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  outstandingAmount,
  studentId,
  currency,
}: ManualPaymentDialogProps) {
  useAuth();
  const _queryClient = useQueryClient();
  const [receiptImage, setReceiptImage] = useState<File | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'checking' | 'valid' | 'duplicate' | null>(null);
  const { locale, isLoading: configLoading } = useTenantConfig();
  const form = useForm<ManualPaymentForm>({
    resolver: zodResolver(manualPaymentSchema),
    defaultValues: {
      receipt_type: "bank_transfer",
      amount: outstandingAmount,
      transaction_date: "",
    },
  });
  useEffect(() => {
    if (!open || configLoading) return;
    // INV-TIME-001: transaction_date becomes payments.payment_date DATE; reset
    // it from the tenant's current calendar day every time the dialog opens.
    form.setValue("transaction_date", tenantToday(locale.timezone));
  }, [configLoading, form, locale.timezone, open]);
  // Verify receipt number uniqueness
  const verifyReceipt = async (receiptNumber: string) => {
    if (!receiptNumber || receiptNumber.length < 3) return;

    setVerificationStatus('checking');
    try {
      const isUnique = await verifyReceiptUniquenessViaBackend(receiptNumber);
      setVerificationStatus(isUnique ? 'valid' : 'duplicate');
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Receipt verification error:", error);
      setVerificationStatus(null);
    }
  };
  /*
   * Records the payment through the backend via the useRecordPayment MUTATION
   * hook (POST /finance/payments). usePayments is a QUERY hook and exposes no
   * recordPayment/isRecording, so destructuring those off it left the button a
   * silent no-op (R74 #8).
   */
  const recordPaymentMut = useRecordPayment();
  const isRecording = recordPaymentMut.isPending;
  const onSubmit = (data: ManualPaymentForm) => {
    if (verificationStatus === 'duplicate') {
      toast.error("This receipt number has already been used");
      return;
    }

    // CreatePaymentDto requires a non-empty UUID student_id; an unlinked invoice
    // would otherwise 400 — guard up-front with a clear message.
    if (!studentId) {
      toast.error("This invoice is not linked to a student; cannot record a payment.");
      return;
    }

    recordPaymentMut.mutate({
      invoice_id: invoiceId,
      student_id: studentId,
      amount: data.amount,
      payment_method: data.receipt_type,
      // CreatePaymentDto requires receipt_number + payment_date (date-only ISO).
      receipt_number: data.receipt_number,
      payment_reference: data.receipt_number,
      payment_date: data.transaction_date,
    }, {
      onSuccess: () => {
        toast.success("Payment recorded successfully");
        onOpenChange(false);
        form.reset();
        setReceiptImage(null);
        setVerificationStatus(null);
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : "Failed to record payment");
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Record Manual Payment</DialogTitle>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Recording payment for Invoice <strong>{invoiceNumber}</strong>. Outstanding amount: <strong>{formatStoredFeeMoney(outstandingAmount, currency)}</strong>
          </AlertDescription>
        </Alert>

        <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="amount">Amount ({resolveStoredFeeCurrency(currency) ?? "currency unavailable"}) *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                {...form.register("amount", { valueAsNumber: true })}
              />
              {form.formState.errors.amount && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.amount.message}</Box>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="receipt_number">Receipt/Reference Number *</Label>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Input
                id="receipt_number"
                {...form.register("receipt_number")}
                onBlur={(e) => verifyReceipt(e.target.value)}
              />
              {verificationStatus === 'checking' && (
                <Badge variant="outline">Checking...</Badge>
              )}
              {verificationStatus === 'valid' && (
                <Badge variant="default" sx={{ gap: 0.5 }}>
                  <CheckCircleIcon sx={{ height: 12, width: 12 }} />
                  Valid
                </Badge>
              )}
              {verificationStatus === 'duplicate' && (
                <Badge variant="destructive" sx={{ gap: 0.5 }}>
                  <CancelIcon sx={{ height: 12, width: 12 }} />
                  Duplicate
                </Badge>
              )}
            </Box>
            {form.formState.errors.receipt_number && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.receipt_number.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="payer_name">Payer Name *</Label>
              <Input id="payer_name" {...form.register("payer_name")} />
              {form.formState.errors.payer_name && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.payer_name.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="transaction_date">Transaction Date *</Label>
              <Input
                id="transaction_date"
                type="date"
                {...form.register("transaction_date")}
              />
            </Box>
          </Box>

          {form.watch("receipt_type") === "bank_transfer" && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="bank_name">Bank Name</Label>
                <Input id="bank_name" {...form.register("bank_name")} />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="payer_account">Account Number</Label>
                <Input id="payer_account" {...form.register("payer_account")} />
              </Box>
            </Box>
          )}

          {(form.watch("receipt_type") === "mpesa" ||
            form.watch("receipt_type") === "mtn_momo" ||
            form.watch("receipt_type") === "airtel_money") && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="payer_phone">Mobile Number</Label>
                <Input id="payer_phone" {...form.register("payer_phone")} placeholder="+254..." />
              </Box>
            )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="verification_notes">Notes (Optional)</Label>
            <Textarea
              id="verification_notes"
              {...form.register("verification_notes")}
              placeholder="Add any additional verification notes..."
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="receipt_image">Upload Receipt Image (Optional)</Label>
            <Box sx={{ borderRadius: 2, p: 2, textAlign: 'center', border: '2px dashed', borderColor: 'divider' }}>
              <Input
                id="receipt_image"
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceiptImage(e.target.files?.[0] || null)}
                sx={{ display: 'none' }}
              />
              <label htmlFor="receipt_image" sx={{ cursor: 'pointer' }}>
                <UploadIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, color: 'text.secondary' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {receiptImage ? receiptImage.name : "Click to upload receipt image or PDF"}
                </Box>
              </label>
            </Box>
          </Box>

          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              This payment will be recorded immediately and the invoice status will be updated.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isRecording || verificationStatus === 'duplicate' || !studentId || configLoading}>
              {isRecording ? "Recording..." : "Record Payment"}
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
