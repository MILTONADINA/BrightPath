import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { fetchPaymentHistoryForTimeline } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

interface PaymentHistoryTimelineProps {
  studentId?: string;
  invoiceId?: string;
}

export function PaymentHistoryTimeline({
  studentId,
  invoiceId,
}: PaymentHistoryTimelineProps) {
  // Fetch real payment data from API
  const { data: payments, isLoading } = useQuery({
    queryKey: ["payment-history", studentId, invoiceId],
    queryFn: async () => {
      if (!studentId && !invoiceId) return [];

      const data = await fetchPaymentHistoryForTimeline({
        studentId,
        invoiceId,
        limit: 20,
      });

      return (data || []).map((p) => ({
        id: p.id,
        // INV-MONEY-001: payments.currency is row-scoped. Preserve both the
        // Decimal wire value and optional unit; the old one-argument formatter
        // silently stamped KES, while an omitted unit must fail closed.
        amount: p.amount,
        currency: p.currency,
        payment_method: p.payment_method || "unknown",
        payment_date: p.payment_date || new Date().toISOString(),
        transaction_id: p.transaction_id || p.id,
        status: p.status || "completed",
      }));
    },
    enabled: !!(studentId || invoiceId),
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {[...Array(3)].map((_, i) => (
              <Skeleton key={`skeleton-${i}`} sx={{ height: 80, width: '100%' }} />
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment History</CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Timeline line */}
          <Box sx={{ position: 'absolute', left: '1rem', top: 0, bottom: 0, width: '2px', bgcolor: 'action.hover' }} />

          {payments && payments.length > 0 ? (
            payments.map((payment) => (
            <Box key={payment.id} sx={{ position: 'relative', pl: 5 }}>
              {/* Timeline dot */}
              <Box sx={{ position: 'absolute', left: '0.625rem', top: '0.25rem', height: '0.75rem', width: '0.75rem', borderRadius: '50%', bgcolor: 'primary.main', border: 2, borderColor: 'background.default' }} />

              <Box sx={{ '& > * + *': { mt: 0.5 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 600 }}>{formatStoredFeeMoney(payment.amount, payment.currency)}</Typography>
                  <Badge variant="outline">
                    <CheckCircleIcon sx={{ height: '0.75rem', width: '0.75rem', mr: 0.5 }} />
                    {payment.status}
                  </Badge>
                </Box>
                <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {payment.payment_method.toUpperCase()} - {payment.transaction_id}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {formatDistanceToNow(new Date(payment.payment_date), {
                    addSuffix: true,
                  })}
                </Typography>
              </Box>
            </Box>
            ))
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <AccessTimeIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1.5, opacity: 0.5 }} />
              <Typography>No payment history available</Typography>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
