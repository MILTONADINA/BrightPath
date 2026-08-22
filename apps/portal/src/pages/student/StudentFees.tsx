/**
 * Student Fees Page
 * View fee statements and payment history
 */


import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";

import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
// import { supabase } from "@/integrations/supabase/client"; // Removed
import { formatCurrency } from "@/lib/utils";
import { formatFeeAggregate, resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import { useStudentProfile, useStudentInvoices, useStudentPayments } from "@/hooks/useStudentPortal";
import { StudentPaymentHistory } from "./StudentPaymentHistory";

import Box from "@mui/material/Box";
import { NON_OWING_INVOICE_STATUSES } from "@/lib/constants/finance";
import { formatDbDate } from "@/lib/db-calendar-date";

/*
interface Invoice { ... } // Replaced by StudentInvoice
*/

/*
interface Payment { ... } // Leaving implicitly typed or using 'any' from service for now as Payment type wasn't exported from service yet. 
// Service returns 'any[]'. I should probably type it better later, but for now matching the hook response.
*/

const StudentFees = () => {


  // Get student ID
  const { data: studentData, isLoading: studentLoading, error: studentError, refetch: retryStudent } = useStudentProfile();

  // Get invoices
  // Cast the hook result if needed, but the hook is typed to return StudentInvoice[] (compatible with UI usage?)
  const { data: invoices, isLoading: invoicesLoading, error: invoicesError, refetch: retryInvoices } = useStudentInvoices(studentData?.id);

  // Get payments
  const { data: payments, isLoading: paymentsLoading, error: paymentsError, refetch: retryPayments } = useStudentPayments(invoices);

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

  const failedRequest = studentError
    ? { error: studentError, title: "Unable to load student profile", retry: retryStudent }
    : invoicesError
      ? { error: invoicesError, title: "Unable to load invoices", retry: retryInvoices }
      : paymentsError
        ? { error: paymentsError, title: "Unable to load payment history", retry: retryPayments }
        : null;

  if (failedRequest) {
    return (
      <ErrorState
        error={failedRequest.error}
        title={failedRequest.title}
        message="Your fee totals and history are hidden because the account data is incomplete."
        retry={() => void failedRequest.retry()}
      />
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

  // VOIDED invoices are not debt. The feed carries every status (the endpoint
  // passes `undefined` for status, so invoice-list-where.helper adds no
  // predicate), and reducing over all of it counted cancelled, refunded and
  // draft invoices into what the student owes.
  const owing = (invoices ?? []).filter(
    (inv) => !NON_OWING_INVOICE_STATUSES.has(String(inv.status ?? "").toLowerCase()),
  );
  const totalInvoiced = owing.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  const totalPaid = owing.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);
  const totalOutstanding = totalInvoiced - totalPaid;
  // These tiles sum across EVERY owing invoice, so no single row's unit
  // describes them. `owing[0].currency` stamped whichever invoice sorted first
  // onto a cross-currency total — the feed is not currency-filtered anywhere on
  // the path (invoice-list-where.helper adds only tenant_id + deleted_at), so a
  // mixed set does reach this page. The resolver answers "mixed" instead.
  const summaryCurrency = resolveFeeAggregateCurrency(owing);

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
              {formatFeeAggregate(totalInvoiced, summaryCurrency)}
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
              {formatFeeAggregate(totalPaid, summaryCurrency)}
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
              {formatFeeAggregate(totalOutstanding, summaryCurrency)}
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
                        {invoice.due_date ? formatDbDate(invoice.due_date, "MMM d, yyyy") : "—"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {formatCurrency(total, invoice.currency ?? "KES")}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {formatCurrency(paid, invoice.currency ?? "KES")}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                        {formatCurrency(balance, invoice.currency ?? "KES")}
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
      {/* Each payment row carries its own `payments.currency`; the list is not
          one invoice-derived unit. Pass a fallback only for rows that omit it,
          and only when the whole ledger is unambiguously one currency. */}
      <StudentPaymentHistory
        payments={payments}
        fallbackCurrency={
          summaryCurrency.kind === "single" ? summaryCurrency.currency : null
        }
      />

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
