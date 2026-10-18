/**
 * Student Fee Search - Invoices Table & Recent Payments Table
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from "@/lib/exact-money";

interface Invoice {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  currency?: string | null;
  status: string;
  due_date: string;
  created_at: string;
  terms?: { name: string } | null;
}

interface Payment {
  id: string;
  amount: string;
  currency?: string | null;
  // Backend (prisma `payments`) returns snake_case payment_method/payment_date.
  // `method`/`paid_at` are kept as optional legacy aliases so the caller's
  // inline cast (StudentFeeSearch) stays structurally compatible.
  payment_method?: string;
  method?: string;
  status: string;
  payment_reference: string;
  payment_date?: string;
  paid_at?: string;
  created_at: string;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case "paid": return "default";
    case "pending": return "secondary";
    case "overdue": return "destructive";
    default: return "secondary";
  }
};

interface FeeInvoicesTableProps {
  invoices: Invoice[];
}

export function FeeInvoicesTable({ invoices }: FeeInvoicesTableProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoices</CardTitle>
      </CardHeader>
      <CardContent>
        {invoices.length === 0 ? (
          <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
            No invoices found for this student
          </Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Term</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => {
                const hasBalance = compareExactMoney(
                  invoice.total_amount,
                  invoice.paid_amount || "0.00",
                ) === 1;
                return (
                  <TableRow
                    key={invoice.id}
                    sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                    onClick={() => { void navigate(`/invoice/${invoice.id}`); }}
                  >
                    <TableCell sx={{ fontWeight: 500 }}>
                      {invoice.invoice_number}
                    </TableCell>
                    <TableCell>{invoice.terms?.name || "N/A"}</TableCell>
                    {/* INV-MONEY-001: invoice and payment rows each carry their own stored unit. */}
                    <TableCell>{formatStoredFeeMoney(invoice.total_amount, invoice.currency)}</TableCell>
                    <TableCell sx={{ color: 'success.main' }}>
                      {formatStoredFeeMoney(invoice.paid_amount || 0, invoice.currency)}
                    </TableCell>
                    <TableCell
                      sx={{ color: hasBalance ? 'error.main' : 'success.main', fontWeight: hasBalance ? 500 : undefined }}
                    >
                      {formatStoredFeeBalance(invoice.total_amount, invoice.paid_amount || 0, invoice.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(invoice.status)}>
                        {invoice.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {invoice.due_date
                        ? formatDbDate(invoice.due_date, "MMM d, yyyy")
                        : "N/A"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

interface FeeRecentPaymentsTableProps {
  payments: Payment[];
}

export function FeeRecentPaymentsTable({ payments }: FeeRecentPaymentsTableProps) {
  if (payments.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Payments</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.slice(0, 5).map((payment) => (
              <TableRow key={payment.id}>
                <TableCell sx={{ fontWeight: 500 }}>
                  {payment.payment_reference}
                </TableCell>
                <TableCell sx={{ color: 'success.main', fontWeight: 500 }}>
                  {formatStoredFeeMoney(payment.amount, payment.currency)}
                </TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method ?? payment.method}</TableCell>
                <TableCell>
                  <Badge variant={getStatusColor(payment.status)}>
                    {payment.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  {payment.payment_date
                    ? formatDbDate(payment.payment_date, "MMM d, yyyy")
                    : payment.paid_at
                      ? format(new Date(payment.paid_at), "MMM d, yyyy")
                    : format(new Date(payment.created_at), "MMM d, yyyy")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
