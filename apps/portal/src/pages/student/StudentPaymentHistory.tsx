import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import Box from "@mui/material/Box";

interface Payment {
  id: string;
  amount: number;
  description: string;
  paid_at?: string | null;
  payment_date?: string | null;
  created_at: string;
  payment_method?: string;
  payment_reference?: string;
  status?: string;
  invoices?: { invoice_number: string; notes?: string | null };
}

interface StudentPaymentHistoryProps {
  payments: Payment[] | undefined;
  currency: string;
}

export function StudentPaymentHistory({ payments, currency }: StudentPaymentHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ReceiptIcon sx={{ height: 20, width: 20 }} />
          Payment History
        </CardTitle>
        <CardDescription>Completed payments</CardDescription>
      </CardHeader>
      <CardContent>
        {!payments || payments.length === 0 ? (
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>No payment history found.</AlertDescription>
          </Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>
                    {format(
                      (() => { const s = payment.paid_at || payment.payment_date || payment.created_at; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); })(),
                      "MMM d, yyyy",
                    )}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box sx={{ fontWeight: 500 }}>{payment.invoices?.invoice_number || "\u2014"}</Box>
                      {payment.invoices?.notes && (
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {payment.invoices.notes}
                        </Box>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method || "\u2014"}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{payment.payment_reference || "\u2014"}</TableCell>
                  <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                    {formatCurrency(Number(payment.amount || 0), currency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="default">
                      {payment.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
