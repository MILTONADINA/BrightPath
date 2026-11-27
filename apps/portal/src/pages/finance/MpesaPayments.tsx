/**
 * M-Pesa Payments
 * View and manage M-Pesa payment integrations
 */

import { useState } from "react";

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
import { useInitiateMpesaPayment, usePaymentStatus } from "@/hooks/useMpesa";
import { resolveMpesaAmount } from '@/components/fees/mpesa-amount';
import Alert from '@mui/material/Alert';

import { ProviderOutcomePanel } from '@/components/ux/ProviderOutcomePanel';
import { useProviderOutcomeGuard } from '@/components/ux/useProviderOutcomeGuard';
import Box from "@mui/material/Box";

export default function MpesaPayments() {

  const [invoiceId, setInvoiceId] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const initiatePayment = useInitiateMpesaPayment();
  const {
    data: paymentStatus,
    isLoading: statusLoading,
    error: statusError,
    refetch: refetchStatus,
  } = usePaymentStatus(paymentId);

  // FR-010: an unknown provider outcome offers check status only; no charge-again.
  const outcomeGuard = useProviderOutcomeGuard(paymentId, (paymentStatus as { status?: string } | null)?.status, statusError);

  const handleInitiate = () => {
    if (invoiceId && phoneNumber && amount) {
      const providerAmount = resolveMpesaAmount(amount, amount, setAmountError);
      if (providerAmount === null) return;
      setAmountError(null);
      initiatePayment.mutate({ invoiceId, phoneNumber, amount: providerAmount }, {
        onError: (error) => outcomeGuard.recordInitiateError(error),
        onSuccess: (data) => {
          if (data?.paymentId) {
            setPaymentId(data.paymentId);
          }
        }
      });
    }
  };

  const typedStatus = paymentStatus as { status?: string; amount?: string; payment_reference?: string } | null;


  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="M-Pesa Payments" description="Initiate and track M-Pesa payments" />
      {outcomeGuard.outcome ? (
        <ProviderOutcomePanel reference={outcomeGuard.outcome.reference} onConfirmed={() => void refetchStatus()} />
      ) : null}

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Provider</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>M-Pesa</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Method</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'blue.600' }}>Mobile Money</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'purple.600' }}>KES</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'orange.600' }}>{typedStatus?.status || "Ready"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Initiate Payment</CardTitle><CardDescription>Send an M-Pesa STK push to customer's phone</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Invoice ID</Label>
              <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="Enter invoice ID..." />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Phone Number</Label>
              <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+254 ..." />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Amount (KES)</Label>
              <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
              {amountError ? <Alert severity="error">{amountError}</Alert> : null}
            </Box>
          </Box>
          <Button onClick={handleInitiate} disabled={!invoiceId || !phoneNumber || !amount || initiatePayment.isPending || !!paymentId || outcomeGuard.locked}>
            {initiatePayment.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <PaymentIcon sx={{ mr: 1, height: 16, width: 16 }} />}
            Send M-Pesa Request
          </Button>
        </CardContent>
      </Card>

      {paymentId && (
        <Card>
          <CardHeader><CardTitle>Payment Status</CardTitle><CardDescription>Tracking payment {paymentId}</CardDescription></CardHeader>
          <CardContent>
            {statusLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : typedStatus ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Status:</Box><Box component="span" sx={{ fontWeight: 700 }}>{typedStatus.status}</Box></Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Amount:</Box><Box component="span" sx={{ fontWeight: 700 }}>{typedStatus.amount}</Box></Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Reference:</Box><Box component="span" sx={{ fontWeight: 700 }}>{typedStatus.payment_reference || "-"}</Box></Box>
              </Box>
            ) : (<Box component="p" sx={{ color: 'text.secondary' }}>No payment data</Box>)}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
