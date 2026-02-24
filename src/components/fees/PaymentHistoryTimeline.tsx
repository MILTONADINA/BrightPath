import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { fetchPaymentHistoryForTimeline } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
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
        amount: Number(p.amount) || 0,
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
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={`skeleton-${i}`} className="h-20 w-full" />
            ))}
          </div>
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
        <div className="relative space-y-4">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-muted" />

          {payments && payments.length > 0 ? (
            payments.map((payment) => (
            <div key={payment.id} className="relative pl-10">
              {/* Timeline dot */}
              <div className="absolute left-2.5 top-1 h-3 w-3 rounded-full bg-primary border-2 border-background" />

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{formatCurrency(payment.amount)}</p>
                  <Badge variant="outline">
                    <CheckCircleIcon className="h-3 w-3 mr-1" />
                    {payment.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {payment.payment_method.toUpperCase()} • {payment.transaction_id}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(payment.payment_date), {
                    addSuffix: true,
                  })}
                </p>
              </div>
            </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <AccessTimeIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No payment history available</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
