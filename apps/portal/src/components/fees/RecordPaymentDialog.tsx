/**
 * Finance Payment Recording Flow
 * Matches specification: Invoice details, payment method selection, amount input,
 * transaction reference, partial payment handling, receipt generation, SMS/email receipt
 */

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
import { Separator } from "@/components/ui/separator";
import { useGenerateReceiptPDF, useRecordPayment, useSendReceiptEmail } from "@/hooks/useFees";
import { useSMS } from "@/hooks/useSMS";
import { useAuth } from "@/contexts/AuthContext";
import { fetchInvoiceStudentProfile } from "@/lib/api/financial";
import { Invoice } from "@/types/common";
import { PaymentMethod } from "./PaymentMethodSelector";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { compareExactMoney, normalizeExactMoney } from "@/lib/exact-money";
import { Box } from "@mui/material";
import { RecordPaymentForm } from "./RecordPaymentForm";
import type { DuplicateVerificationState } from "./DuplicatePaymentDetector";
import { ReceiptOptions } from "./ReceiptOptions";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { PaymentCommitNotices } from "./record-payment-receipt";
import { blankPaymentForm, isPaymentOutcomeUnknown, isReplayedPayment, REPLAYED_PAYMENT_MESSAGE, type PaymentCommitPhase } from "./record-payment-outcome";

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: string;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoice,
  balance,
}: RecordPaymentDialogProps) {
  const recordPaymentMutation = useRecordPayment();
  const sendReceiptEmailMutation = useSendReceiptEmail();
  const generateReceiptMutation = useGenerateReceiptPDF();
  const { sendSMSAsync } = useSMS();
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [clientOperationId, setClientOperationId] = useState(() =>
    crypto.randomUUID(),
  );
  const [operationPaymentDate, setOperationPaymentDate] = useState<
    string | null
  >(null);
  // The INVOICE carries the unit the charge was raised in. `profile.currency`
  // does not exist — /users/me/profile selects id, tenant_id, school_id,
  // organization_id, full_name, email, phone, gender, avatar_url, status,
  // onboarding_complete, consents and the timestamps — so every read fell
  // through to the "KES" literal and the receipt SMS stated the wrong unit for
  // any school outside Kenya.
  const invoiceCurrency = invoice?.currency ?? "KES";

  // `amount` is the user's typed text, not a float. CreatePaymentDto.amount is
  // @IsExactMoney: the backend takes an exact decimal STRING and rejects a JSON
  // number outright, so the field is never coerced on the way to the body.
  const [formData, setFormData] = useState(() => blankPaymentForm(balance));

  const [commitPhase, setCommitPhase] = useState<PaymentCommitPhase>("idle");
  const [unresolvedMethod, setUnresolvedMethod] = useState<PaymentMethod | null>(null);
  const [generateReceipt, setGenerateReceipt] = useState(true);
  const [sendEmailReceipt, setSendEmailReceipt] = useState(false);
  const [sendSMSReceipt, setSendSMSReceipt] = useState(false);
  const [duplicateVerification, setDuplicateVerification] =
    useState<DuplicateVerificationState>("idle");

  const needsDuplicateVerification =
    formData.payment_reference.length > 0 &&
    (formData.method === "mpesa" ||
      formData.method === "mtn_momo" ||
      formData.method === "airtel_money");

  // The logical payment is settled: the next one gets its own id and day.
  const closeAndReset = () => {
    onOpenChange(false);
    setClientOperationId(crypto.randomUUID());
    setOperationPaymentDate(null);
    setFormData(blankPaymentForm(balance));
    setGenerateReceipt(true);
    setSendEmailReceipt(false);
    setSendSMSReceipt(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (configLoading) return;

    // Resolve once so persistence and every follow-up receipt in this submit
    // agree on the tenant's calendar day even if midnight passes mid-flight.
    const paymentDate = operationPaymentDate ?? tenantToday(locale.timezone);
    if (operationPaymentDate === null) setOperationPaymentDate(paymentDate);

    // Refuse anything that cannot cross the wire exactly (a third decimal, an
    // exponent, free text) instead of rounding it into the ledger.
    const exactAmount = normalizeExactMoney(formData.amount);
    if (exactAmount === null) {
      toast.error("Enter a payment amount with at most 2 decimal places");
      return;
    }
    if ((compareExactMoney(exactAmount, "0.00") ?? -1) <= 0) {
      toast.error("Payment amount must be greater than zero");
      return;
    }

    if (compareExactMoney(exactAmount, balance) === 1) {
      toast.error(
        `Payment amount cannot exceed balance of ${formatCurrency(
          balance,
          invoiceCurrency
        )}`
      );
      return;
    }

    if (needsDuplicateVerification && duplicateVerification !== "clear") {
      toast.error(
        duplicateVerification === "duplicate"
          ? "This transaction reference has already been recorded"
          : "Transaction reference verification must succeed before recording this payment",
      );
      return;
    }

    // Another method is another ledger namespace: it would not replay.
    if (unresolvedMethod !== null && formData.method !== unresolvedMethod) {
      toast.error("An unconfirmed payment may already be recorded. Check the invoice's payment history before recording it another way.");
      return;
    }

    const paymentRef = formData.payment_reference || clientOperationId;

    setCommitPhase("sending");
    try {
      // The server derives the payment's intent id from receipt_number, so it
      // is held (with the payment day) for the logical payment, not per send.
      const payment = await recordPaymentMutation.mutateAsync({
        invoice_id: invoice.id,
        student_id: invoice.student_id,
        receipt_number: `RCP-${clientOperationId}`,
        amount: exactAmount,
        payment_method: formData.method,
        payment_reference: paymentRef,
        status: "completed",
        payment_date: paymentDate,
        ...(formData.phone_number ? { phone_number: formData.phone_number } : {}),
      });

      setCommitPhase("idle");
      setUnresolvedMethod(null);
      // A replay stored nothing: say so, send no receipt, and rotate the intent.
      if (isReplayedPayment(payment)) {
        toast.warning(REPLAYED_PAYMENT_MESSAGE, { duration: Infinity, closeButton: true });
        closeAndReset();
        return;
      }
      toast.success("Payment recorded");
      if (generateReceipt && payment?.id) {
        // Receipt generation owns its own success/error notifications and opens
        // the returned PDF. Keep it separate from the already-persisted payment.
        generateReceiptMutation.mutate({ paymentId: payment.id });
      }

      if (sendEmailReceipt && payment) {
        try {
          // The backend /finance/invoices/:id/student-profile selects
          // students.profiles.email — the receipt-email endpoint
          // (ReceiptEmailDto.recipientEmail @IsEmail) needs the address, not a
          // profile UUID, so read and forward `email` under the hook's { email } key.
          const invoiceData = await fetchInvoiceStudentProfile(invoice.id) as {
            students?: { profiles?: { email?: string | null } | null } | null;
          } | null;

          const parentEmail =
            invoiceData?.students?.profiles?.email ?? undefined;

          if (parentEmail) {
            const delivery = await sendReceiptEmailMutation.mutateAsync({
              paymentId: payment.id,
              email: parentEmail,
            });
            if (delivery.sent) {
              toast.success("Email receipt sent");
            } else {
              toast.warning(delivery.message || "Email receipt was not sent");
            }
          } else {
            toast.warning("Parent email not found. Email receipt not sent.");
          }
        } catch (emailError) {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("Failed to send email receipt:", emailError);
            })
            .catch(() => {});
          toast.error("Failed to send email receipt");
        }
      }

      if (sendSMSReceipt && formData.phone_number && payment) {
        try {
          await sendSMSAsync({
            tenant_id: profile?.tenant_id || "",
            to: formData.phone_number,
            message: `Payment Receipt: Invoice ${
              invoice.invoice_number
            }, Amount: ${formatCurrency(
              formData.amount,
              invoiceCurrency
            )}, Reference: ${paymentRef}`,
          });
          toast.success("SMS receipt sent");
        } catch {
          toast.error("Failed to send SMS receipt");
        }
      }

      closeAndReset();
    } catch (error: unknown) {
      if (isPaymentOutcomeUnknown(error)) {
        setCommitPhase("unconfirmed");
        setUnresolvedMethod(formData.method);
        toast.error("Payment not confirmed: it may or may not have been recorded. Record it again to confirm.");
        return;
      }
      setCommitPhase("idle");
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to record payment: ${errorMessage}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record a payment for invoice {invoice.invoice_number}
          </DialogDescription>
        </DialogHeader>
        <Box component="form" onSubmit={(e) => { void handleSubmit(e); }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            <RecordPaymentForm
              invoice={invoice}
              balance={balance}
              currency={invoiceCurrency}
              formData={formData}
              onFormDataChange={setFormData}
              onDuplicateVerificationChange={setDuplicateVerification}
            />

            <Separator />

            <PaymentCommitNotices phase={commitPhase} />

            <ReceiptOptions
              generateReceipt={generateReceipt}
              onGenerateReceiptChange={setGenerateReceipt}
              sendEmailReceipt={sendEmailReceipt}
              onSendEmailReceiptChange={setSendEmailReceipt}
              sendSMSReceipt={sendSMSReceipt}
              onSendSMSReceiptChange={setSendSMSReceipt}
              hasPhoneNumber={!!formData.phone_number}
            />
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                recordPaymentMutation.isPending ||
                configLoading ||
                (needsDuplicateVerification && duplicateVerification !== "clear")
              }
            >
              {recordPaymentMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
