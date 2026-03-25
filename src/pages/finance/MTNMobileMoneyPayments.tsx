/**
 * MTN Mobile Money Payments
 * Initiate and track MTN Mobile Money payments
 */

import PaymentsIcon from "@mui/icons-material/Payments";
import { ErrorState } from "@/components/shared/ErrorState";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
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
import { useInitiateMTNPayment, useMTNPaymentStatus } from "@/hooks/useMTNMobileMoney";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function MTNMobileMoneyPayments() {
  const { t } = useTranslation('pages');
  const [invoiceId, setInvoiceId] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [currency, setCurrency] = useState("UGX");
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const initiatePayment = useInitiateMTNPayment();
  const { data: paymentStatus, isLoading: paymentStatusLoading, error: paymentStatusError } = useMTNPaymentStatus(paymentId);

  const handleInitiate = () => {
    if (!invoiceId || !phoneNumber) return;
    initiatePayment.mutate({ invoiceId, phoneNumber, currency }, {
      onSuccess: (data) => {
        if (data?.paymentId) setPaymentId(data.paymentId);
      }
    });
  };

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", completed: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="MTN Mobile Money" description="Initiate and track MTN Mobile Money payments" />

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{currency}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            {paymentStatus?.status === "completed" ? <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />}
          </CardHeader>
          <CardContent>
            {paymentId && paymentStatus ? (
              <Badge className={statusColors[paymentStatus.status] || ""}>{paymentStatus.status}</Badge>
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
      </Box>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Enter payment details</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Invoice ID</Label>
              <Input placeholder="Enter invoice ID" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Phone Number</Label>
              <Input placeholder="e.g. 256771234567" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Currency</Label>
              <Input placeholder="UGX" value={currency} onChange={(e) => setCurrency(e.target.value)} />
            </Box>
          </Box>
          <Button onClick={handleInitiate} disabled={initiatePayment.isPending || !invoiceId || !phoneNumber}>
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
                <p><strong>Status:</strong> <Badge className={statusColors[paymentStatus.status] || ""}>{paymentStatus.status}</Badge></p>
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
