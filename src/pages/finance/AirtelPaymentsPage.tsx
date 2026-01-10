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

export default function AirtelPaymentsPage() {
  const { t } = useTranslation('pages');
  const [searchParams] = useSearchParams();
  const paymentId = searchParams.get("id") || null;
  const { data: payment, isLoading, error: paymentError } = useAirtelPaymentStatus(paymentId);

  if (isLoading && paymentId) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };

  if (!paymentId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Airtel Payments" description="Track Airtel Money payments" />
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>Enter a payment ID to track</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Airtel Payment" description={`Payment: ${paymentId}`} />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Provider</CardTitle>
            <PhoneAndroidIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-red-600">Airtel Money</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            {payment?.status === "completed" || payment?.status === "paid" ? (
              <CheckCircleIcon className="h-4 w-4 text-green-500" />
            ) : (
              <PendingIcon className="h-4 w-4 text-yellow-500" />
            )}
          </CardHeader>
          <CardContent><Badge className={statusColors[payment?.status || ""] || ""}>{payment?.status || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Amount</CardTitle>
            <PaymentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">UGX {payment?.amount?.toLocaleString() || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Phone</CardTitle>
            <PhoneAndroidIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold">{payment?.phone_number || "-"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Details</CardTitle><CardDescription>Payment information</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Reference</span><span className="font-mono">{payment?.payment_reference || "-"}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Transaction</span><span className="font-mono">{payment?.transaction_ref || "-"}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Created</span><span>{payment?.created_at ? format(new Date(payment.created_at), "MMM d, yyyy h:mm a") : "-"}</span></div>
          <div className="flex justify-between py-2"><span className="text-muted-foreground">Paid At</span><span>{payment?.paid_at ? format(new Date(payment.paid_at), "MMM d, yyyy h:mm a") : "-"}</span></div>
        </CardContent>
      </Card>
    </div>
  );
}
