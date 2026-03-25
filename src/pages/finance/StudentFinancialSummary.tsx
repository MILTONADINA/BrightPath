/**
 * Student Financial Summary
 * View student invoices and payment history
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PaymentIcon from "@mui/icons-material/Payment";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStudentFinancialSummary, useStudentInvoices, useStudentPayments } from "@/hooks/queries/useFinancial";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface FinancialSummary { total_invoiced: number; total_paid: number; outstanding_balance: number; }
interface Invoice { id: string; invoice_number: string; amount: number; status: string; due_date: string; }
interface Payment { id: string; amount: number; payment_date: string; method: string; reference?: string; }

export default function StudentFinancialSummary() {
  const { t } = useTranslation('pages');
  const [studentId, setStudentId] = useState("");
  
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useStudentFinancialSummary(studentId);
  const { data: invoices, isLoading: invoicesLoading, error: invoicesError } = useStudentInvoices(studentId);
  const { data: payments, isLoading: paymentsLoading, error: paymentsError } = useStudentPayments(studentId);

  const isLoading = summaryLoading || invoicesLoading || paymentsLoading;

  const typedSummary = (summary || { total_invoiced: 0, total_paid: 0, outstanding_balance: 0 }) as FinancialSummary;
  const typedInvoices = (invoices || []) as unknown as Invoice[];
  const typedPayments = (payments || []) as unknown as Payment[];

  const statusColors: Record<string, string> = { paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", overdue: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Financial Summary" description="View student financial information" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Student ID</Label>
        <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID to view financials..." />
      </Box>

      {studentId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {studentId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
                <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>${typedSummary.total_invoiced?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
                <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${typedSummary.total_paid?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
                <AccountBalanceWalletIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>${typedSummary.outstanding_balance?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Payment Rate</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedSummary.total_invoiced ? ((typedSummary.total_paid / typedSummary.total_invoiced) * 100).toFixed(0) : 0}%</Box></CardContent>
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
                          <TableCell>${inv.amount?.toLocaleString()}</TableCell>
                          <TableCell>{format(new Date(inv.due_date), "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[inv.status] || ""}>{inv.status}</Badge></TableCell>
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
                          <TableCell>{format(new Date(pay.payment_date), "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500, color: 'success.main' }}>${pay.amount?.toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline">{pay.method}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No payments</Box>)}
              </CardContent>
            </Card>
          </Box>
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
