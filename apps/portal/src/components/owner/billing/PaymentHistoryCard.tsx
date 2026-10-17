import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Payment } from "@/types/common";
import { Box } from "@mui/material";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";

type CurrencyPayment = Pick<Payment, "id" | "amount" | "status" | "created_at"> & {
  currency?: string | null;
  payment_method?: string;
  method?: string;
  payment_reference?: string;
  transaction_id?: string | null;
  transaction_ref?: string | null;
  paid_at?: string | null;
  processed_at?: string | null;
};

const formatPaymentMoney = (payment: CurrencyPayment): string => {
  return formatSubscriptionMoney(payment.amount, payment.currency);
};

export function PaymentHistoryCard({ payments }: { payments: CurrencyPayment[] }) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "failed":
        return <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "pending":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default:
        return null;
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      mpesa: "M-Pesa",
      bank_transfer: "Bank Transfer",
      card: "Card",
      cash: "Cash",
      check: "Check",
    };
    return labels[method] || method;
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Loaded subscription payments</CardDescription>
          </Box>
          <AttachMoneyIcon sx={{ height: { xs: 28, sm: 24, md: 20 }, width: { xs: 28, sm: 24, md: 20 }, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent>
        <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflowX: 'auto' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Date</TableHead>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Reference</TableHead>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Method</TableHead>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Amount</TableHead>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Status</TableHead>
                <TableHead sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>Transaction</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', color: 'text.secondary', fontSize: { xs: '1rem', sm: '0.875rem' }, py: { xs: 4, sm: 3 } }}>
                    No payments found
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                      {payment.paid_at ?? payment.processed_at
                        ? format(new Date((payment.paid_at ?? payment.processed_at)!), "MMM dd, yyyy")
                        : format(new Date(payment.created_at), "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500, fontSize: { xs: '1rem', sm: '0.875rem' } }}>{payment.payment_reference ?? payment.transaction_id ?? payment.id}</TableCell>
                    <TableCell sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>{getPaymentMethodLabel(payment.payment_method ?? payment.method ?? "unknown")}</TableCell>
                    <TableCell sx={{ fontSize: { xs: '1rem', sm: '0.875rem' } }}>{formatPaymentMoney(payment)}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 0.75 } }}>
                        {getStatusIcon(payment.status)}
                        <Badge variant={payment.status === "completed" ? "default" : "secondary"} sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>
                          {payment.status}
                        </Badge>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
                      {payment.transaction_ref ?? payment.transaction_id ?? "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}
