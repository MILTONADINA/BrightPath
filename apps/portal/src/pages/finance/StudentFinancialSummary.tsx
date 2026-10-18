/**
 * Student Financial Summary
 * View student invoices and payment history
 */

import { useState } from "react";

import ReceiptIcon from "@mui/icons-material/Receipt";
import PaymentIcon from "@mui/icons-material/Payment";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStudentFinancialSummary, useStudentInvoices, useStudentPayments } from "@/hooks/queries/useFinancial";
import type { MappedInvoiceWireRow } from "@/lib/api/financial/invoice-row-mapper";
import { feeLedgerMatchesSummary, formatFeeAggregate, formatStoredFeeMoney, resolveFeeAggregateCurrency } from "@/lib/fee-currency";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney, exactMoneyRatioPercent } from '@/lib/exact-money';
import { CreditNotesCard } from "@/components/finance/CreditNotesCard";

interface FinancialSummary { totalInvoiced: string; totalPaid: string; totalBalance: string; invoiceCount: number; paymentCount: number; }
interface Payment { id: string; amount: string; currency?: string | null; payment_date: string; payment_method: string; reference?: string; }

const NON_OWING_STATUSES = new Set(["draft", "cancelled", "refunded"]);

export default function StudentFinancialSummary() {

  const [studentId, setStudentId] = useState("");
  
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useStudentFinancialSummary(studentId);
  const { data: invoices, isLoading: invoicesLoading, error: invoicesError } = useStudentInvoices(studentId);
  const { data: payments, isLoading: paymentsLoading, error: paymentsError } = useStudentPayments(studentId);

  const isLoading = summaryLoading || invoicesLoading || paymentsLoading;
  const failedReads = [
    summaryError && "summary",
    invoicesError && "invoice history",
    paymentsError && "payment history",
  ].filter((label): label is string => Boolean(label));

  const typedSummary = (summary || { totalInvoiced: '0.00', totalPaid: '0.00', totalBalance: '0.00', invoiceCount: 0, paymentCount: 0 }) as FinancialSummary;
  const typedInvoices: MappedInvoiceWireRow[] = invoices || [];
  const typedPayments = (payments || []) as unknown as Payment[];
  const owingInvoices = typedInvoices.filter((invoice) => !NON_OWING_STATUSES.has(invoice.status));
  // The invoice adapter exhausts the server's keyset pages. Reconcile that
  // complete ledger to the independently loaded summary before naming a unit.
  const hasCompleteLedger = feeLedgerMatchesSummary(owingInvoices, {
    totalInvoiced: typedSummary.totalInvoiced,
    totalPaid: typedSummary.totalPaid,
    totalOutstanding: typedSummary.totalBalance,
  });
  const summaryCurrency = resolveFeeAggregateCurrency(owingInvoices, hasCompleteLedger);
  const canCalculateRate = summaryCurrency.kind === "single" ||
    (summaryCurrency.kind === "empty" && compareExactMoney(typedSummary.totalInvoiced, '0.00') === 0);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { paid: "success", pending: "warning", overdue: "destructive", cancelled: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Financial Summary" description="View student financial information" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Student ID</Label>
        <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID to view financials..." />
      </Box>

      {studentId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {studentId && !isLoading && failedReads.length > 0 && (
        <Alert severity="error">
          Unable to load {failedReads.join(", ")}. Financial totals and history are hidden because the ledger is incomplete.
        </Alert>
      )}

      {studentId && !isLoading && failedReads.length === 0 && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
                <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(typedSummary.totalInvoiced, summaryCurrency)}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
                <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{formatFeeAggregate(typedSummary.totalPaid, summaryCurrency)}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
                <AccountBalanceWalletIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{formatFeeAggregate(typedSummary.totalBalance, summaryCurrency)}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Payment Rate</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{canCalculateRate ? `${Math.round(exactMoneyRatioPercent(typedSummary.totalPaid, typedSummary.totalInvoiced) ?? 0)}%` : "—" /* justified: rounds a dimensionless display percentage, not money */}</Box></CardContent>
            </Card>
          </Box>

          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
            <Card>
              <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>{typedInvoices.length} invoices</CardDescription></CardHeader>
              <CardContent>
                {typedInvoices.length > 0 ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Invoice #</TableHead><TableHead>Amount</TableHead><TableHead>Due</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {typedInvoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell sx={{ fontWeight: 500 }}>{inv.invoice_number}</TableCell>
                          <TableCell>{formatStoredFeeMoney(inv.total_amount, inv.currency)}</TableCell>
                          <TableCell>{formatDbDate(inv.due_date, "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[inv.status] || "outline"}>{inv.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No invoices</Box>)}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Payments</CardTitle><CardDescription>{typedPayments.length} payments</CardDescription></CardHeader>
              <CardContent>
                {typedPayments.length > 0 ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {typedPayments.map((pay) => (
                        <TableRow key={pay.id}>
                          <TableCell>{formatDbDate(pay.payment_date, "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500, color: 'success.main' }}>{formatStoredFeeMoney(pay.amount, pay.currency)}</TableCell>
                          <TableCell><Badge variant="outline">{pay.payment_method}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No payments</Box>)}
              </CardContent>
            </Card>
          </Box>
          <CreditNotesCard studentId={studentId} invoices={typedInvoices} />
        </>
      )}

      {!studentId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ReceiptIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Student ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter a student ID above to view their financial summary.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
