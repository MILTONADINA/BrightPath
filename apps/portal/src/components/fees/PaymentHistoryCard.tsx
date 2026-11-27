import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CircularProgress from "@mui/material/CircularProgress";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Badge } from "@/components/ui/badge";
import { useInvoicePayments } from "@/hooks/useMpesa";
import { format } from "date-fns";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { ErrorState } from '@/components/shared/ErrorState';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/** Row shape served by GET /finance/invoices/:id/payments as rendered here. */
interface InvoicePaymentRow {
  id: string;
  created_at: string;
  method: string;
  transaction_ref?: string | null;
  payment_reference?: string | null;
  amount: string;
  currency?: string | null;
  status: string;
}

interface PaymentHistoryCardProps {
  invoiceId: string;
}

export function PaymentHistoryCard({ invoiceId }: PaymentHistoryCardProps) {
  const { data: payments, isLoading, error, refetch } = useInvoicePayments(invoiceId);

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      completed: "default",
      pending: "secondary",
      failed: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  const getMethodDisplay = (method: string) => {
    return method === "mpesa" ? "M-Pesa" : method;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
          <CircularProgress sx={{  height: '1.5rem', width: '1.5rem', color: 'text.secondary'  }} />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
        <CardContent>
          <ErrorState error={error} title="Payment history unavailable" retry={() => void refetch()} />
        </CardContent>
      </Card>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ReceiptIcon sx={{ height: '1.25rem', width: '1.25rem' }} />
            Payment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No payments recorded yet</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ReceiptIcon sx={{ height: '1.25rem', width: '1.25rem' }} />
          Payment History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment: InvoicePaymentRow) => (
              <TableRow key={payment.id}>
                <TableCell>
                  {format(new Date(payment.created_at), "MMM d, yyyy HH:mm")}
                </TableCell>
                <TableCell>{getMethodDisplay(payment.method)}</TableCell>
                <TableCell>
                  <Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                    {payment.transaction_ref || payment.payment_reference}
                  </Box>
                </TableCell>
                <TableCell sx={{ fontWeight: 500 }}>
                  {/* INV-MONEY-001: payments carry their own currency; the invoice route may serve any tenant unit. */}
                  {formatStoredFeeMoney(payment.amount, payment.currency)}
                </TableCell>
                <TableCell>{getStatusBadge(payment.status)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
