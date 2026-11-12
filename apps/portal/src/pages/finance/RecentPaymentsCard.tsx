import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { format } from "date-fns";
import Box from "@mui/material/Box";

// Matches the backend GET /finance/payments/recent (paymentsService.findRecent)
// shape: flat student fields, `payment_method`, and the linked invoice number.
export interface PaymentRecord {
  id: string;
  amount?: string;
  /** payments.currency — its own column, not the invoice's. */
  currency?: string | null;
  payment_method?: string | null;
  payment_date?: string;
  created_at?: string;
  students?: { first_name?: string; last_name?: string } | null;
  invoices?: { invoice_number?: string } | null;
}

interface RecentPaymentsCardProps {
  payments: PaymentRecord[] | undefined;
  error: unknown;
  onViewAll: () => void;
}

export function RecentPaymentsCard({ payments, error, onViewAll }: RecentPaymentsCardProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Recent Payments</CardTitle>
            <CardDescription>Latest payment transactions</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={onViewAll}>
            View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        {error ? (
          <Box sx={{ minHeight: '200px' }}>
            <ErrorState
              error={error}
              title="Failed to load payments"
              message="Unable to load recent payments. Please try again."
            />
          </Box>
        ) : payments && payments.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {payments.slice(0, 5).map((payment: PaymentRecord) => {
              const paymentAmount = payment.amount ?? '0.00';
              const studentName = payment.students
                ? `${payment.students.first_name ?? ""} ${payment.students.last_name ?? ""}`.trim() || "Unknown Student"
                : "Unknown Student";
              const invoiceNumber = payment.invoices?.invoice_number || "N/A";
              const paymentMethod = payment.payment_method || "unknown";
              const createdAt = payment.payment_date || payment.created_at || new Date().toISOString();

              return (
                <Box
                  key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {studentName}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Invoice: {invoiceNumber} • {format(new Date(createdAt), "MMM d, yyyy")}
                    </Box>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>
                      {/* payments.currency is its own column; this card is not
                          currency-filtered, so the row must label itself. */}
                      {formatStoredFeeMoney(paymentAmount, payment.currency)}
                    </Box>
                    <Badge variant="outline" sx={{ mt: 0.5, textTransform: 'capitalize' }}>
                      {String(paymentMethod)}
                    </Badge>
                  </Box>
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <CreditCardIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No payments yet</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
