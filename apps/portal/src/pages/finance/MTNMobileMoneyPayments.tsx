/**
 * MTN Mobile Money Payments
 * Initiate and track MTN Mobile Money payments
 */

import PaymentsIcon from "@mui/icons-material/Payments";

import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import { useMemo, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInitiateMTNPayment, useMTNPaymentStatus } from "@/hooks/useMTNMobileMoney";
import { useInvoices } from "@/hooks/useFees";
import { formatStoredFeeMoney, deriveStoredFeeBalance } from "@/lib/fee-currency";
import { compareExactMoney, normalizeExactMoney } from "@/lib/exact-money";
import { ErrorState } from '@/components/shared/ErrorState';
import { InvoiceContinuationControls } from '@/components/finance/InvoiceContinuationControls';

import { ProviderOutcomePanel } from '@/components/ux/ProviderOutcomePanel';
import { useProviderOutcomeGuard } from '@/components/ux/useProviderOutcomeGuard';
import Box from "@mui/material/Box";

export default function MTNMobileMoneyPayments() {

  const [invoiceId, setInvoiceId] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const initiatePayment = useInitiateMTNPayment();
  const {
    data: paymentStatus,
    isLoading: statusLoading,
    error: statusError,
    refetch: refetchStatus,
  } = useMTNPaymentStatus(paymentId);

  // FR-010: an unknown provider outcome offers check status only; no charge-again.
  const outcomeGuard = useProviderOutcomeGuard(paymentId, paymentStatus?.status, statusError);

  // Only invoices with an outstanding balance can be paid. The picker supplies a
  // real invoice UUID (satisfies @IsUUID) and its outstanding balance becomes the
  // `amount` the backend DTO requires (@IsExactMoney, >= 1).
  const {
    data: invoices,
    error: invoicesError,
    fetchNextPage,
    hasNextPage,
    isError: isInvoicesError,
    isFetchingNextPage,
    loadMoreError,
    refetch: refetchInvoices,
    restartFromFirstPage,
    snapshotConflict,
  } = useInvoices();
  const payableInvoices = useMemo(
    () =>
      (Array.isArray(invoices) ? invoices : []).filter(
        (inv) =>
          compareExactMoney(
            deriveStoredFeeBalance(inv.total_amount, inv.paid_amount),
            "0.00",
          ) === 1 && inv.status !== "cancelled",
      ),
    [invoices],
  );
  const selectedInvoice = payableInvoices.find((inv) => inv.id === invoiceId) ?? null;
  // INV-MONEY-002: derive the outstanding balance from the ledger and carry it
  // as an exact decimal string — MobileMoneyInitiateDto rejects a JSON number.
  const amount = selectedInvoice
    ? deriveStoredFeeBalance(selectedInvoice.total_amount, selectedInvoice.paid_amount)
    : null;
  const exactAmount = amount === null ? null : normalizeExactMoney(amount);
  // INV-MONEY-001: the payable invoice owns the denomination. A country-wide
  // MTN default cannot truthfully label every tenant's invoice.
  const currency = selectedInvoice?.currency ?? null;
  const displayedCurrency = paymentStatus?.currency ?? currency;

  const handleInitiate = () => {
    if (!invoiceId || !phoneNumber || !exactAmount || exactAmount === "0.00" || !currency) return;
    initiatePayment.mutate({ invoiceId, phoneNumber, amount: exactAmount, currency }, {
      onError: (error) => outcomeGuard.recordInitiateError(error),
      onSuccess: (data) => {
        if (data?.paymentId) setPaymentId(data.paymentId);
      }
    });
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", completed: "success", failed: "destructive" };


  if (isInvoicesError) {
    return (
      <ErrorState
        error={invoicesError}
        title="Invoices unavailable"
        message="Outstanding invoices could not be loaded. Retry before starting a mobile money charge."
        retry={() => void refetchInvoices()}
        retryLabel="Retry invoices"
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="MTN Mobile Money" description="Initiate and track MTN Mobile Money payments" />
      {outcomeGuard.outcome ? (
        <ProviderOutcomePanel reference={outcomeGuard.outcome.reference} onConfirmed={() => void refetchStatus()} />
      ) : null}

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Provider</CardTitle>
            <PaymentsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>MTN MoMo</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{currency ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            {paymentStatus?.status === "completed" ? <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />}
          </CardHeader>
          <CardContent>
            {paymentId && paymentStatus ? (
              <Badge variant={statusColors[paymentStatus.status] || "outline"}>{paymentStatus.status}</Badge>
            ) : (<Box sx={{ color: 'text.secondary' }}>Not started</Box>)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Amount</CardTitle>
            <PaymentsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{displayedCurrency ? formatStoredFeeMoney(paymentStatus?.amount ?? amount, displayedCurrency) : "—"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Enter payment details</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Invoice</Label>
              <Select value={invoiceId} onValueChange={setInvoiceId}>
                <SelectTrigger aria-label="Invoice">
                  <SelectValue placeholder="Select an invoice" />
                </SelectTrigger>
                <SelectContent>
                  {payableInvoices.map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>
                      {inv.invoice_number} — {formatStoredFeeMoney(deriveStoredFeeBalance(inv.total_amount, inv.paid_amount), inv.currency)} outstanding
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Phone Number</Label>
              <Input placeholder="e.g. 256771234567" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>{currency ? `Amount (${currency})` : "Amount"}</Label>
              <Input value={selectedInvoice ? formatStoredFeeMoney(amount, selectedInvoice.currency) : ""} placeholder="Select an invoice" readOnly disabled />
            </Box>
          </Box>
          <InvoiceContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />
          <Button onClick={handleInitiate} disabled={initiatePayment.isPending || !!paymentId || outcomeGuard.locked || !invoiceId || !phoneNumber || !exactAmount || exactAmount === "0.00" || !currency}>
            {initiatePayment.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Initiate Payment
          </Button>
        </CardContent>
      </Card>

      {paymentId && (
        <Card>
          <CardHeader><CardTitle>Payment Status</CardTitle><CardDescription>Tracking payment: {paymentId.slice(0, 8)}...</CardDescription></CardHeader>
          <CardContent>
            {statusLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CircularProgress sx={{ height: 16, width: 16 }} /> Checking status...</Box>
            ) : paymentStatus ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <p><strong>Status:</strong> <Badge variant={statusColors[paymentStatus.status] || "outline"}>{paymentStatus.status}</Badge></p>
                <p><strong>Amount:</strong> {displayedCurrency ? formatStoredFeeMoney(paymentStatus.amount, displayedCurrency) : "Currency unavailable"}</p>
                <p><strong>Reference:</strong> {paymentStatus.payment_reference || "-"}</p>
              </Box>
            ) : (<Box component="p" sx={{ color: 'text.secondary' }}>No payment data</Box>)}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
