/**
 * Student Fees Page
 * View fee statements and payment history
 */

import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
// import { supabase } from "@/integrations/supabase/client"; // Removed
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { useStudentProfile, useStudentInvoices, useStudentPayments } from "@/hooks/useStudentPortal";
import { StudentInvoice } from "@/lib/api/student-portal";

/*
interface Invoice { ... } // Replaced by StudentInvoice
*/

/*
interface Payment { ... } // Leaving implicitly typed or using 'any' from service for now as Payment type wasn't exported from service yet. 
// Service returns 'any[]'. I should probably type it better later, but for now matching the hook response.
*/

const StudentFees = () => {

  const { profile } = useAuth(); // Used for currency and tenant_id check indirectly

  // Get student ID
  const { data: studentData, isLoading: studentLoading } = useStudentProfile();

  // Get invoices
  // Cast the hook result if needed, but the hook is typed to return StudentInvoice[] (compatible with UI usage?)
  const { data: invoices, isLoading: invoicesLoading } = useStudentInvoices(studentData?.id);

  // Get payments
  const { data: payments, isLoading: paymentsLoading } = useStudentPayments(invoices);

  // Calculate summary
  const totalInvoiced = invoices?.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0) || 0;
  const totalPaid = invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;
  const totalOutstanding = totalInvoiced - totalPaid;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircleIcon className="h-4 w-4 text-green-600" />;
      case "partial":
        return <AccessTimeIcon className="h-4 w-4 text-yellow-600" />;
      case "pending":
        return <AccessTimeIcon className="h-4 w-4 text-orange-600" />;
      case "overdue":
        return <ErrorIcon className="h-4 w-4 text-red-600" />;
      default:
        return <DescriptionIcon className="h-4 w-4" />;
    }
  };

  const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case "paid":
        return "default";
      case "partial":
        return "secondary";
      case "overdue":
        return "destructive";
      default:
        return "outline";
    }
  };

  const isLoading = studentLoading || invoicesLoading || paymentsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!studentData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Fees"
          description="View statements and payment history"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Fees"
        description="View statements and payment history"
      />

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(totalInvoiced, profile?.currency || "KES")}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(totalPaid, profile?.currency || "KES")}
            </div>
          </CardContent>
        </Card>

        <Card className={totalOutstanding > 0 ? "border-destructive" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding Balance</CardTitle>
            <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalOutstanding > 0 ? "text-destructive" : "text-green-600"}`}>
              {formatCurrency(totalOutstanding, profile?.currency || "KES")}
            </div>
            {totalOutstanding > 0 && (
              <p className="text-xs text-muted-foreground mt-1">Contact parent for payment</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fee Statements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Fee Statements
          </CardTitle>
          <CardDescription>All invoices for your account</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>No invoices found.</AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => {
                  const total = Number(invoice.total_amount || 0);
                  const paid = Number(invoice.paid_amount || 0);
                  const balance = total - paid;

                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div>{invoice.description || "School Fees"}</div>
                          {invoice.terms?.name && (
                            <div className="text-xs text-muted-foreground">
                              {invoice.terms.name}
                              {invoice.academic_years?.name && ` - ${invoice.academic_years.name}`}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(total, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(paid, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(balance, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(invoice.status)} className="flex items-center gap-1 w-fit">
                          {getStatusIcon(invoice.status)}
                          {invoice.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ReceiptIcon className="h-5 w-5" />
            Payment History
          </CardTitle>
          <CardDescription>Completed payments</CardDescription>
        </CardHeader>
        <CardContent>
          {!payments || payments.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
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
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment: { id: string; amount: number; description: string; paid_at: string | null; created_at: string; invoices?: { invoice_number: string; description: string } }) => (
                  <TableRow key={payment.id}>
                    <TableCell>
                      {payment.paid_at
                        ? format(new Date(payment.paid_at), "MMM d, yyyy")
                        : format(new Date(payment.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium" onClick={() => handlePay(payment.id, payment.amount, payment.description, payment)}>{payment.invoices?.invoice_number || "—"}</div>
                        {payment.invoices?.description && (
                          <div className="text-xs text-muted-foreground">
                            {payment.invoices.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="capitalize">{payment.payment_method || "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{payment.payment_reference || "—"}</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(Number(payment.amount || 0), profile?.currency || "KES")}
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

      {/* Info Notice */}
      <Alert>
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>
          For payments or any fee-related inquiries, please contact your parent/guardian or the school finance office.
        </AlertDescription>
      </Alert>
    </div>
  );
};

export default StudentFees;
