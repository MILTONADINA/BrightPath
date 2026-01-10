/**
 * Airtel Money Payments
 * View and manage Airtel Money payment integrations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import PaymentIcon from "@mui/icons-material/Payment";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import ReceiptIcon from "@mui/icons-material/Receipt";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useInitiateAirtelPayment, useAirtelPaymentStatus } from "@/hooks/useAirtelMoney";
import { useTranslation } from "react-i18next";

export default function AirtelMoneyPayments() {
  const { t } = useTranslation('pages');
  const [invoiceId, setInvoiceId] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const initiatePayment = useInitiateAirtelPayment();
  const { data: paymentStatus, isLoading: paymentStatusLoading, error: paymentStatusError } = useAirtelPaymentStatus(paymentId);

  const handleInitiate = () => {
    if (invoiceId && phoneNumber) {
      initiatePayment.mutate({ invoiceId, phoneNumber }, {
        onSuccess: (data) => {
          if (data?.paymentId) {
            setPaymentId(data.paymentId);
          }
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Airtel Money Payments" description="Initiate and track Airtel Money payments" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Provider</CardTitle>
            <PaymentIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-red-600">Airtel Money</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Method</CardTitle>
            <PhoneAndroidIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">Mobile Money</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currency</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-blue-600">UGX</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-purple-600">{paymentStatus?.status || "Ready"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Send a payment request to customer's phone</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Invoice ID</Label>
              <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="Enter invoice ID..." />
            </div>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 ..." />
            </div>
          </div>
          <Button onClick={handleInitiate} disabled={!invoiceId || !phoneNumber || initiatePayment.isPending}>
            {initiatePayment.isPending ? <CircularProgress size={16} className="mr-2" /> : <PaymentIcon className="mr-2 h-4 w-4" />}
            Send Payment Request
          </Button>
        </CardContent>
      </Card>

      {paymentId && (
        <Card>
          <CardHeader><CardTitle>Payment Status</CardTitle><CardDescription>Tracking payment {paymentId}</CardDescription></CardHeader>
          <CardContent>
            {statusLoading ? (
              <div className="flex items-center justify-center py-8"><CircularProgress /></div>
            ) : paymentStatus ? (
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-muted-foreground">Status:</span><span className="font-bold">{paymentStatus.status}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Amount:</span><span className="font-bold">{paymentStatus.amount}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Reference:</span><span className="font-bold">{paymentStatus.payment_reference || "-"}</span></div>
              </div>
            ) : (<p className="text-muted-foreground">No payment data</p>)}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
