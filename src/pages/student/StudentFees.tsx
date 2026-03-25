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
import Box from "@mui/material/Box";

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
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "partial":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "pending":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "overdue":
        return <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default:
        return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
        </Box>
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Fees"
          description="View statements and payment history"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Fees"
        description="View statements and payment history"
      />

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(totalInvoiced, profile?.currency || "KES")}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {formatCurrency(totalPaid, profile?.currency || "KES")}
            </Box>
          </CardContent>
        </Card>

        <Card className={totalOutstanding > 0 ? "border-destructive" : ""}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding Balance</CardTitle>
            <CreditCardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalOutstanding > 0 ? "text-destructive" : "text-green-600"}`}>
              {formatCurrency(totalOutstanding, profile?.currency || "KES")}
            </div>
            {totalOutstanding > 0 && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Contact parent for payment</Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Fee Statements */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Fee Statements
          </CardTitle>
          <CardDescription>All invoices for your account</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>No invoices found.</AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Paid</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Balance</TableHead>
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
                      <TableCell sx={{ fontWeight: 500 }}>{invoice.invoice_number}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <div>{invoice.description || "School Fees"}</div>
                          {invoice.terms?.name && (
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {invoice.terms.name}
                              {invoice.academic_years?.name && ` - ${invoice.academic_years.name}`}
                            </Box>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "—"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {formatCurrency(total, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {formatCurrency(paid, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                        {formatCurrency(balance, profile?.currency || "KES")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(invoice.status)} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: 'fit-content' }}>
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
                {payments.map((payment: { id: string; amount: number; description: string; paid_at: string | null; created_at: string; invoices?: { invoice_number: string; description: string } }) => (
                  <TableRow key={payment.id}>
                    <TableCell>
                      {payment.paid_at
                        ? format(new Date(payment.paid_at), "MMM d, yyyy")
                        : format(new Date(payment.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <Box sx={{ fontWeight: 500 }}>{payment.invoices?.invoice_number || "—"}</Box>
                        {payment.invoices?.description && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {payment.invoices.description}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{payment.payment_method || "—"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{payment.payment_reference || "—"}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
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
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          For payments or any fee-related inquiries, please contact your parent/guardian or the school finance office.
        </AlertDescription>
      </Alert>
    </Box>
  );
};

export default StudentFees;
