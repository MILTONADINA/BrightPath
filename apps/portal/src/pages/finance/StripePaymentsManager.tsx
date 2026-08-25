/**
 * Stripe Payments Manager
 * Initiate and track Stripe payments
 */

import PaymentsIcon from "@mui/icons-material/Payments";

import CreditCardIcon from "@mui/icons-material/CreditCard";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useInitiateStripePayment, useStripePaymentStatus } from "@/hooks/useStripe";
import { normalizeExactMoney } from "@/lib/exact-money";
import { StripeProvider } from "@/components/payments/StripeProvider";
import { StripeCardForm } from "@/components/payments/StripeCardForm";
import { ErrorState } from '@/components/shared/ErrorState';

import Box from "@mui/material/Box";

export default function StripePaymentsManager() {

  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [intent, setIntent] = useState<{
    clientSecret: string;
    publishableKey: string;
    // The charge is raised in the INVOICE's currency, which this page cannot
    // know before the intent comes back — the operator only types an id and a
    // number. The card form must label the amount with the server's answer.
    currency: string;
  } | null>(null);

  const initiatePayment = useInitiateStripePayment();
  const {
    data: paymentStatus,
    isLoading: statusLoading,
    error: statusError,
    refetch: refetchStatus,
  } = useStripePaymentStatus(paymentId);

  const handleInitiate = () => {
    if (!invoiceId || !amount) return;
    // INV-MONEY-002: send the operator's typed text as an exact decimal string;
    // an amount that cannot be carried exactly is refused, not rounded.
    const exactAmount = normalizeExactMoney(amount);
    if (exactAmount === null) return;
    initiatePayment.mutate({ invoiceId, amount: exactAmount }, {
      onSuccess: (data) => {
        // This used to read `data.paymentId` and `data.checkoutUrl`. Neither
        // has ever been on this response — a Stripe PaymentIntent has no
        // hosted checkout URL — so both guards were permanently false: the
        // page created a LIVE PaymentIntent and a pending payments row, then
        // dead-ended with the Status tile still reading "Not started" and a
        // toast telling the operator to "complete the payment" with no way to.
        // The intent is confirmed client-side with clientSecret +
        // publishableKey, exactly as StripePaymentDialog already does.
        if (data?.paymentId) setPaymentId(data.paymentId);
        if (data?.clientSecret && data?.publishableKey) {
          setIntent({
            clientSecret: data.clientSecret,
            publishableKey: data.publishableKey,
            currency: data.currency ?? "KES",
          });
        }
      }
    });
  };

  const handleConfirmed = () => {
    setIntent(null);
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", completed: "success", failed: "destructive" };

  if (paymentId && statusError) {
    return (
      <ErrorState
        error={statusError}
        title="Payment status unavailable"
        message="The payment may still be processing. Do not start another charge; retry this status check."
        retry={() => void refetchStatus()}
        retryLabel="Retry status"
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Stripe Payments" description="Initiate and track Stripe card payments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Provider</CardTitle>
            <CreditCardIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Stripe</Box></CardContent>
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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{paymentStatus?.amount?.toLocaleString() || "0"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</CardTitle>
            <PaymentsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }} data-testid="payment-currency">{paymentStatus?.currency ?? "\u2014"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Enter payment details</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Invoice ID</Label>
              <Input placeholder="Enter invoice ID" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {/* No currency in the label: the charge is raised in the
                  INVOICE's currency (finance-gateway-stripe.service resolves
                  ctx.currency), which is unknown until an invoice is chosen. */}
              <Label>Amount</Label>
              <Input placeholder="e.g. 5000" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Box>
          </Box>
          <Button onClick={handleInitiate} disabled={initiatePayment.isPending || !!paymentId || !invoiceId || !amount}>
            {initiatePayment.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <CreditCardIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Pay with Stripe
          </Button>
        </CardContent>
      </Card>

      {intent && (
        <Card>
          <CardHeader>
            <CardTitle>Complete Payment</CardTitle>
            <CardDescription>Enter card details to confirm this charge</CardDescription>
          </CardHeader>
          <CardContent>
            <StripeProvider
              clientSecret={intent.clientSecret}
              publishableKey={intent.publishableKey}
            >
              <StripeCardForm
                amount={Number(amount) || 0}
                currency={intent.currency}
                onSuccess={handleConfirmed}
                onError={() => undefined}
              />
            </StripeProvider>
          </CardContent>
        </Card>
      )}

      {paymentId && (
        <Card>
          <CardHeader><CardTitle>Payment Status</CardTitle><CardDescription>Tracking: {paymentId.slice(0, 8)}...</CardDescription></CardHeader>
          <CardContent>
            {statusLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CircularProgress sx={{ height: 16, width: 16 }} /> Checking status...</Box>
            ) : paymentStatus ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <p><strong>Status:</strong> <Badge variant={statusColors[paymentStatus.status] || "outline"}>{paymentStatus.status}</Badge></p>
                <p><strong>Amount:</strong> {paymentStatus.amount?.toLocaleString()}</p>
                <p><strong>Reference:</strong> {paymentStatus.payment_reference || "-"}</p>
              </Box>
            ) : (<Box component="p" sx={{ color: 'text.secondary' }}>No payment data</Box>)}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
