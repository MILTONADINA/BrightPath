import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useInfiniteQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { fetchPaymentHistoryForTimeline } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDbDate } from "@/lib/db-calendar-date";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/ErrorState";

interface PaymentHistoryTimelineProps {
  studentId?: string;
  invoiceId?: string;
}

export function PaymentHistoryTimeline({
  studentId,
  invoiceId,
}: PaymentHistoryTimelineProps) {
  // Fetch real payment data from API
  const history = useInfiniteQuery({
    queryKey: ["payment-history", studentId, invoiceId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPaymentHistoryForTimeline({
        studentId,
        invoiceId,
        limit: 20,
        after: pageParam,
      }),
    getNextPageParam: (page) =>
      page.meta.hasMore ? page.meta.nextCursor ?? undefined : undefined,
    enabled: !!(studentId || invoiceId),
  });
  const payments = (history.data?.pages.flatMap((page) => page.data) ?? []).map(
      (p) => ({
        id: p.id,
        // INV-MONEY-001: payments.currency is row-scoped. Preserve both the
        // Decimal wire value and optional unit; the old one-argument formatter
        // silently stamped KES, while an omitted unit must fail closed.
        amount: p.amount,
        currency: p.currency,
        payment_method: p.payment_method || "unknown",
        payment_date: p.payment_date || "",
        transaction_id: p.transaction_id || p.id,
        status: p.status || "completed",
      }),
    );

  if (history.isLoading) {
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

  if (history.error) {
    return (
      <ErrorState
        error={history.error}
        title="Failed to load payment history"
        message="Payment history is unavailable. Retry before relying on this timeline."
        retry={() => void history.refetch()}
      />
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
                  {formatDbDate(payment.payment_date, "MMM d, yyyy")}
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
          {history.hasNextPage && (
            <Button
              variant="outline"
              disabled={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              {history.isFetchingNextPage ? "Loading…" : "Load older payments"}
            </Button>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
