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
    <div className="space-y-6">
      <PageHeader title="Financial Summary" description="View student financial information" />

      <div className="space-y-2 max-w-md">
        <Label>Student ID</Label>
        <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID to view financials..." />
      </div>

      {studentId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {studentId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
                <ReceiptIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">${typedSummary.total_invoiced?.toLocaleString() || 0}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                <PaymentIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">${typedSummary.total_paid?.toLocaleString() || 0}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
                <AccountBalanceWalletIcon className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-600">${typedSummary.outstanding_balance?.toLocaleString() || 0}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Payment Rate</CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedSummary.total_invoiced ? ((typedSummary.total_paid / typedSummary.total_invoiced) * 100).toFixed(0) : 0}%</div></CardContent>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>{typedInvoices.length} invoices</CardDescription></CardHeader>
              <CardContent>
                {typedInvoices.length > 0 ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Invoice #</TableHead><TableHead>Amount</TableHead><TableHead>Due</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {typedInvoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                          <TableCell>${inv.amount?.toLocaleString()}</TableCell>
                          <TableCell>{format(new Date(inv.due_date), "MMM d, yyyy")}</TableCell>
                          <TableCell className="text-center"><Badge className={statusColors[inv.status] || ""}>{inv.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (<div className="text-center py-8 text-muted-foreground">No invoices</div>)}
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
                          <TableCell className="font-medium text-green-600">${pay.amount?.toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline">{pay.method}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (<div className="text-center py-8 text-muted-foreground">No payments</div>)}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {!studentId && (
        <Card>
          <CardContent className="py-12 text-center">
            <ReceiptIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Student ID</h3>
            <p className="text-muted-foreground">Enter a student ID above to view their financial summary.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
