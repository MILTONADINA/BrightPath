/**
 * Airtel Payments Page
 * View and initiate Airtel Money payments
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { ErrorState } from "@/components/shared/ErrorState";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAirtelPaymentStatus } from "@/hooks/useAirtelMoney";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function AirtelPaymentsPage() {
  const { t } = useTranslation('pages');
  const [searchParams] = useSearchParams();
  const paymentId = searchParams.get("id") || null;
  const { data: payment, isLoading, error: paymentError } = useAirtelPaymentStatus(paymentId);

  if (isLoading && paymentId) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };

  if (!paymentId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Airtel Payments" description="Track Airtel Money payments" />
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>Enter a payment ID to track</p>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Airtel Payment" description={`Payment: ${paymentId}`} />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Provider</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'red.600' }}>Airtel Money</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            {payment?.status === "completed" || payment?.status === "paid" ? (
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            ) : (
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            )}
          </CardHeader>
          <CardContent><Badge className={statusColors[payment?.status || ""] || ""}>{payment?.status || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Amount</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>UGX {payment?.amount?.toLocaleString() || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Phone</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{payment?.phone_number || "-"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Details</CardTitle><CardDescription>Payment information</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Reference</Box><Box component="span" sx={{ fontFamily: 'monospace' }}>{payment?.payment_reference || "-"}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Transaction</Box><Box component="span" sx={{ fontFamily: 'monospace' }}>{payment?.transaction_ref || "-"}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Created</Box><span>{payment?.created_at ? format(new Date(payment.created_at), "MMM d, yyyy h:mm a") : "-"}</span></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Paid At</Box><span>{payment?.paid_at ? format(new Date(payment.paid_at), "MMM d, yyyy h:mm a") : "-"}</span></Box>
        </CardContent>
      </Card>
    </Box>
  );
}
