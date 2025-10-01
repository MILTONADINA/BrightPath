import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface PaymentHistoryTimelineProps {
  studentId?: string;
  invoiceId?: string;
}

export function PaymentHistoryTimeline({
  studentId,
  invoiceId,
}: PaymentHistoryTimelineProps) {
  // Mock data - in real app, fetch from API
  const payments = [
    {
      id: "1",
      amount: 30000,
      payment_method: "mpesa",
      payment_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      transaction_id: "RFT123456789",
      status: "completed",
    },
    {
      id: "2",
      amount: 15000,
      payment_method: "bank",
      payment_date: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
      transaction_id: "BNK987654321",
      status: "completed",
    },
    {
      id: "3",
      amount: 5000,
      payment_method: "cash",
      payment_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      transaction_id: "CSH456789123",
      status: "completed",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative space-y-4">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-muted" />

          {payments.map((payment, index) => (
            <div key={payment.id} className="relative pl-10">
              {/* Timeline dot */}
              <div className="absolute left-2.5 top-1 h-3 w-3 rounded-full bg-primary border-2 border-background" />

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{formatCurrency(payment.amount)}</p>
                  <Badge variant="outline">
                    <CheckCircle className="h-3 w-3 mr-1" />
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
          ))}

          {payments.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No payment history available</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}