/**
 * Airtel Payments Page
 * View and initiate Airtel Money payments
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatCalendarDate } from "@/lib/format-calendar-date";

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
import { ProviderOutcomePanel } from '@/components/ux/ProviderOutcomePanel';
import { isUnknownProviderStatus } from '@/components/ux/ux-provider-outcome';

import Box from "@mui/material/Box";

export default function AirtelPaymentsPage() {

  const [searchParams] = useSearchParams();
  const paymentId = searchParams.get("id") || null;
  const {
    data: payment,
    isLoading,
    error: statusError,
    refetch: refetchStatus,
  } = useAirtelPaymentStatus(paymentId);

  if (isLoading && paymentId) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // FR-010: a status that cannot be read, or a provider outcome the record
  // calls unknown, offers check status by the original reference only.
  if (paymentId && (statusError || isUnknownProviderStatus(payment?.status))) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Airtel Payment" description={`Payment: ${paymentId}`} />
        <ProviderOutcomePanel reference={paymentId} onConfirmed={() => void refetchStatus()} />
      </Box>
    );
  }

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { completed: "success", pending: "warning", failed: "destructive" };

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
            {payment?.status === "completed" ? (
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            ) : (
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            )}
          </CardHeader>
          <CardContent><Badge variant={statusColors[payment?.status || ""] || "outline"}>{payment?.status || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Amount</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          {/* Was a hardcoded "UGX" — Airtel Money runs in UGX, TZS, KES, RWF, ZMW
              and more, and payments.currency states which. `amount` is
              @db.Decimal so it arrives as a STRING: .toLocaleString() on it
              returned the raw ungrouped digits. */}
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatStoredFeeMoney(payment?.amount ?? null, payment?.currency ?? null)}</Box></CardContent>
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
          {/* The "Transaction" row read `payment.transaction_ref`, a column
              `payments` does not have, so it rendered a permanent "-" beside a
              Reference row that already carries the provider id. Removed
              rather than left as furniture. */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Created</Box><span>{payment?.created_at ? format(new Date(payment.created_at), "MMM d, yyyy h:mm a") : "-"}</span></Box>
          {/* `paid_at` is not a column either; the real one is `payment_date`,
              which is @db.Date — a calendar DAY. Rendering it with a time
              format would print a fabricated 12:00 AM and shift the day for
              every viewer west of UTC. */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Paid On</Box><span>{payment?.payment_date ? formatCalendarDate(payment.payment_date) : "-"}</span></Box>
        </CardContent>
      </Card>
    </Box>
  );
}
