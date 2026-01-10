/**
 * Stripe Payments Manager
 * Initiate and track Stripe payments
 */

import PaymentsIcon from "@mui/icons-material/Payments";
import { ErrorState } from "@/components/shared/ErrorState";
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
import { useTranslation } from "react-i18next";

export default function StripePaymentsManager() {
  const { t } = useTranslation('pages');
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const initiatePayment = useInitiateStripePayment();
  const { data: paymentStatus, isLoading: paymentStatusLoading, error: paymentStatusError } = useStripePaymentStatus(paymentId);

  const handleInitiate = () => {
    if (!invoiceId || !amount) return;
    initiatePayment.mutate({ invoiceId, amount: parseFloat(amount) }, {
      onSuccess: (data) => {
        if (data?.paymentId) setPaymentId(data.paymentId);
        if (data?.checkoutUrl) window.open(data.checkoutUrl, "_blank");
      }
    });
  };

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", completed: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Stripe Payments" description="Initiate and track Stripe card payments" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Provider</CardTitle>
            <CreditCardIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">Stripe</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            {paymentStatus?.status === "completed" ? <CheckCircleIcon className="h-4 w-4 text-green-500" /> : <PendingIcon className="h-4 w-4 text-yellow-500" />}
          </CardHeader>
          <CardContent>
            {paymentId && paymentStatus ? (
              <Badge className={statusColors[paymentStatus.status] || ""}>{paymentStatus.status}</Badge>
            ) : (<div className="text-muted-foreground">Not started</div>)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Amount</CardTitle>
            <PaymentsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{paymentStatus?.amount?.toLocaleString() || "0"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currency</CardTitle>
            <PaymentsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">KES</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Enter payment details</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Invoice ID</Label>
              <Input placeholder="Enter invoice ID" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Amount (KES)</Label>
              <Input placeholder="e.g. 5000" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
          </div>
          <Button onClick={handleInitiate} disabled={initiatePayment.isPending || !invoiceId || !amount}>
            {initiatePayment.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <CreditCardIcon className="h-4 w-4 mr-2" />}
            Pay with Stripe
          </Button>
        </CardContent>
      </Card>

      {paymentId && (
        <Card>
          <CardHeader><CardTitle>Payment Status</CardTitle><CardDescription>Tracking: {paymentId.slice(0, 8)}...</CardDescription></CardHeader>
          <CardContent>
            {statusLoading ? (
              <div className="flex items-center gap-2"><CircularProgress className="h-4 w-4" /> Checking status...</div>
            ) : paymentStatus ? (
              <div className="space-y-2">
                <p><strong>Status:</strong> <Badge className={statusColors[paymentStatus.status] || ""}>{paymentStatus.status}</Badge></p>
                <p><strong>Amount:</strong> {paymentStatus.amount?.toLocaleString()}</p>
                <p><strong>Reference:</strong> {paymentStatus.payment_reference || "-"}</p>
              </div>
            ) : (<p className="text-muted-foreground">No payment data</p>)}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
