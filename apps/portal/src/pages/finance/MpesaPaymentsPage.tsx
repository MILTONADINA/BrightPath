/**
 * M-Pesa Payments Page
 * View and initiate M-Pesa payments
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { ErrorState } from "@/components/shared/ErrorState";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useInvoicePayments } from "@/hooks/useMpesa";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";

import Box from "@mui/material/Box";
import { formatFeeAggregate, formatStoredFeeMoney, resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import { sumPaymentAmounts } from './mpesa-payment-totals';
import { isUnknownProviderStatus } from "@/components/ux/ux-provider-outcome";

interface Payment { id: string; amount: unknown; currency?: string | null; status: string; method?: string; phone_number?: string; transaction_ref?: string; created_at: string; paid_at?: string }

export default function MpesaPaymentsPage() {
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get("invoice") || undefined;
  const { data: payments, isLoading, error, } = useInvoicePayments(invoiceId);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedPayments = (payments || []) as Payment[];
  const completed = typedPayments.filter(p => p.status === "completed" || p.status === "paid");
  const pending = typedPayments.filter(p => p.status === "pending");
  const totalAmount = sumPaymentAmounts(completed);
  const completedCurrency = resolveFeeAggregateCurrency(completed);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { completed: "success", paid: "success", pending: "warning", failed: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="M-Pesa Payments" description={invoiceId ? `Invoice: ${invoiceId}` : "View M-Pesa payments"} />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPayments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pending.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Amount</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalAmount === null ? "Amount unavailable" : formatFeeAggregate(totalAmount, completedCurrency)}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Payments</CardTitle><CardDescription>{typedPayments.length} payments</CardDescription></CardHeader>
        <CardContent>
          {typedPayments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Phone</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead>Reference</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPayments.slice(0, 20).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{format(new Date(p.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell>{p.phone_number || "-"}</TableCell>
                  <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>{typeof p.amount === "string" || typeof p.amount === "number" ? formatStoredFeeMoney(p.amount, p.currency) : "Amount unavailable"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{p.transaction_ref || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={isUnknownProviderStatus(p.status) ? "warning" : statusColors[p.status] || "outline"}>{isUnknownProviderStatus(p.status) ? "Not confirmed: check status" : p.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
