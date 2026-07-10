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
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStudentFinancialSummary, useStudentInvoices, useStudentPayments } from "@/hooks/queries/useFinancial";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface FinancialSummary { totalInvoiced: number; totalPaid: number; totalBalance: number; invoiceCount: number; paymentCount: number; }
interface Invoice { id: string; invoice_number: string; amount: number; status: string; due_date: string; }
interface Payment { id: string; amount: number; payment_date: string; payment_method: string; reference?: string; }

export default function StudentFinancialSummary() {

  const [studentId, setStudentId] = useState("");
  
  const { data: summary, isLoading: summaryLoading, } = useStudentFinancialSummary(studentId);
  const { data: invoices, isLoading: invoicesLoading, } = useStudentInvoices(studentId);
  const { data: payments, isLoading: paymentsLoading, } = useStudentPayments(studentId);

  const isLoading = summaryLoading || invoicesLoading || paymentsLoading;

  const typedSummary = (summary || { totalInvoiced: 0, totalPaid: 0, totalBalance: 0, invoiceCount: 0, paymentCount: 0 }) as FinancialSummary;
  const typedInvoices = (invoices || []) as unknown as Invoice[];
  const typedPayments = (payments || []) as unknown as Payment[];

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

      {studentId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
                <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>${typedSummary.totalInvoiced?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
                <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${typedSummary.totalPaid?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
                <AccountBalanceWalletIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>${typedSummary.totalBalance?.toLocaleString() || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Payment Rate</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedSummary.totalInvoiced ? ((typedSummary.totalPaid / typedSummary.totalInvoiced) * 100).toFixed(0) : 0}%</Box></CardContent>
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
                          <TableCell>{format(new Date(pay.payment_date), "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500, color: 'success.main' }}>${pay.amount?.toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline">{pay.payment_method}</Badge></TableCell>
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
