import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";

interface Payment {
  id: string;
  // payments.amount is `Decimal @db.Decimal(15, 2)` — it arrives as a STRING
  // over the wire, which is why the cell coerces with Number() below.
  amount: number | string;
  /**
   * `payments.currency` is its own column (baseline migration: VARCHAR(3)
   * DEFAULT 'KES'), not the invoice's. A settlement or refund can be booked in
   * a different unit from the invoice it clears, so the row must label itself.
   */
  currency?: string | null;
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
  /**
   * Unit to fall back to when a row carries none — the caller's ledger
   * default. It is NOT the label for every row: this component used to stamp
   * one invoice-derived unit on the whole list.
   */
  fallbackCurrency?: string | null;
}

export function StudentPaymentHistory({ payments, fallbackCurrency }: StudentPaymentHistoryProps) {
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
                    {/* payment_date is `DateTime @db.Date` — a calendar DAY.
                        formatDbDate keeps that day put instead of letting the
                        viewer's timezone drag it back to the day before. */}
                    {formatDbDate(
                      payment.paid_at || payment.payment_date || payment.created_at,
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
                    {/* `??` would be wrong here: a stored NULL is a LEGACY KES
                        row (resolveStoredFeeCurrency), not a missing field, and
                        must not silently borrow the caller's unit. Only an
                        ABSENT column falls back. */}
                    {formatStoredFeeMoney(
                      payment.amount,
                      payment.currency !== undefined
                        ? payment.currency
                        : (fallbackCurrency ?? null),
                    )}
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
