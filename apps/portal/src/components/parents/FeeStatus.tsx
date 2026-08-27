import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentInvoices, fetchStudentPayments } from "@/lib/api/parent";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  aggregateStoredFeeLedger,
  formatFeeAggregate,
  formatStoredFeeMoney,
  resolveFeeAggregateCurrency,
} from '@/lib/fee-currency';
import { compareExactMoney, exactMoneyRatioPercent } from '@/lib/exact-money';
import { NON_OWING_INVOICE_STATUSES } from '@/lib/constants/finance';

interface FeeStatusProps {
  studentId: string;
}

export function FeeStatus({ studentId }: FeeStatusProps) {
  const invoiceQuery = useQuery({
    queryKey: ["student-invoices-status", studentId],
    queryFn: () => fetchStudentInvoices(studentId),
    enabled: !!studentId,
  });

  const paymentQuery = useQuery({
    queryKey: ["student-payments-status", studentId],
    queryFn: () => fetchStudentPayments(studentId),
    enabled: !!studentId,
  });

  if (invoiceQuery.isLoading || paymentQuery.isLoading) {
    return <Box sx={{ color: 'text.secondary' }}>Loading fee status…</Box>;
  }

  if (invoiceQuery.error || paymentQuery.error) {
    return (
      <Box role="alert" sx={{ color: 'error.main' }}>
        Fee information is unavailable because the account ledger is incomplete.
      </Box>
    );
  }

  const invoices = invoiceQuery.data ?? [];
  const payments = paymentQuery.data ?? [];
  const owingInvoices = invoices.filter(
    (invoice) => !NON_OWING_INVOICE_STATUSES.has(invoice.status.toLowerCase()),
  );
  const ledger = aggregateStoredFeeLedger(owingInvoices);
  const totalFees = ledger.totalInvoiced;
  const paidFees = ledger.totalPaid;
  const pendingFees = ledger.totalOutstanding;
  const ledgerComplete = totalFees !== null && paidFees !== null && pendingFees !== null;
  const aggregateCurrency = resolveFeeAggregateCurrency(owingInvoices, ledgerComplete);
  const canCompareAggregate = aggregateCurrency.kind === 'single';
  const paymentPercentage =
    !canCompareAggregate || totalFees === null || paidFees === null
      ? null
      : compareExactMoney(totalFees, '0.00') === 0
        ? 0
        : exactMoneyRatioPercent(paidFees, totalFees);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid": return "default";
      case "partial": return "secondary";
      case "pending": return "destructive";
      default: return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid": return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "partial": return <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "pending": return <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default: return null;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Fee Summary */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Fees</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(totalFees, aggregateCurrency)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Annual amount</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Paid</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{formatFeeAggregate(paidFees, aggregateCurrency)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {paymentPercentage === null ? 'Progress unavailable' : `${paymentPercentage}% paid`}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Pending</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{formatFeeAggregate(pendingFees, aggregateCurrency)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Outstanding</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Payment Progress */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <Box component="span">Overall Progress</Box>
              <Box component="span">{paymentPercentage === null ? '—' : `${paymentPercentage}%`}</Box>
            </Box>
            {paymentPercentage === null ? (
              <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                Payment progress unavailable
              </Box>
            ) : (
              <Progress value={paymentPercentage} sx={{ height: 12 }} />
            )}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
              <Box component="span">{formatFeeAggregate(paidFees, aggregateCurrency)} paid</Box>
              <Box component="span">{formatFeeAggregate(totalFees, aggregateCurrency)} total</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Fee Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Breakdown by Term</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
             <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>No fee records found</Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{inv.invoice_number}</TableCell>
                    <TableCell>{formatStoredFeeMoney(inv.total_amount, inv.currency)}</TableCell>
                    <TableCell>{formatStoredFeeMoney(inv.paid_amount, inv.currency)}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getStatusIcon(inv.status)}
                        <Badge variant={getStatusColor(inv.status)}>
                          {inv.status}
                        </Badge>
                      </Box>
                    </TableCell>
                    <TableCell>{formatDbDate(inv.due_date, "PP")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {payments.length === 0 ? (
               <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>No recent payments</Box>
            ) : (
              payments.map((payment) => (
                <Box key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ height: 40, width: 40, borderRadius: '50%', bgcolor: 'success.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                    </Box>
                    <Box>
                      <Box component="p" sx={{ fontWeight: 500 }}>{formatStoredFeeMoney(payment.amount, payment.currency)}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {payment.payment_method} • {payment.transaction_reference || "N/A"}
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{formatDbDate(payment.payment_date, "PP")}</Box>
                    <Badge variant="default">{payment.status}</Badge>
                  </Box>
                </Box>
              ))
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button>
              <CreditCardIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Make Payment
            </Button>
            <Button variant="outline">
              <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Download Statement
            </Button>
            <Button variant="outline">
              <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Download Receipt
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
