/**
 * Finance Reconciliation Page
 * Match payments to invoices and handle exceptions
 */

import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LinkIcon from "@mui/icons-material/Link";
import ReceiptIcon from "@mui/icons-material/Receipt";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MatchPaymentDialog } from "./MatchPaymentDialog";
import { ReconciliationDatasetState, ReconciliationSummary } from "./ReconciliationDatasetState";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchUnmatchedPayments,
  fetchUnpaidInvoices,
  fetchStudentInvoicesForMatch,
  matchPaymentToInvoice,
  autoMatchPayments,
} from "@/lib/api/finance";
import type { UnmatchedPayment } from "@/lib/api/finance";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { isPastDueDay, tenantToday } from "@/lib/date/tenant-day";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
const Reconciliation = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("unmatched");
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<UnmatchedPayment | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");

  // invoices.due_date is @db.Date — a calendar DAY at UTC midnight. The row flag
  // below was `new Date(invoice.due_date) < new Date()`, which turns true the
  // moment UTC ticks over (03:00 Nairobi, 01:00 Lagos), so a bursar reconciling
  // ON the due date saw every due-today invoice stamped "Overdue" all day while
  // the server still counted it current (finance-dashboard.service.ts:43-46,
  // `due_date: { lt: startOfTenantLocalDay(...) }`). See @/lib/date/tenant-day.
  const { locale } = useTenantConfig();
  const today = tenantToday(locale?.timezone);

  // Fetch unmatched payments (invoice_id is null)
  const {
    data: unmatchedPayments,
    isLoading: paymentsLoading,
    error: paymentsError,
    refetch: refetchPayments,
  } = useQuery({
    queryKey: ["unmatched-payments", profile?.tenant_id],
    queryFn: () => fetchUnmatchedPayments(profile?.tenant_id ?? undefined),
    enabled: !!profile?.tenant_id,
  });

  // Fetch unpaid invoices (balance > 0)
  const {
    data: unpaidInvoices,
    isLoading: invoicesLoading,
    error: invoicesError,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ["unpaid-invoices", profile?.tenant_id],
    queryFn: () => fetchUnpaidInvoices(profile?.tenant_id ?? undefined),
    enabled: !!profile?.tenant_id,
  });

  // For matching: get invoices for the selected payment's student
  const { data: studentInvoices } = useQuery({
    queryKey: ["student-invoices-for-match", selectedPayment?.student_id, profile?.tenant_id],
    queryFn: () => fetchStudentInvoicesForMatch(selectedPayment!.student_id),
    enabled: !!profile?.tenant_id && !!selectedPayment?.student_id,
  });

  // Match payment to invoice mutation
  const matchMutation = useMutation({
    mutationFn: async ({ paymentId, invoiceId }: { paymentId: string; invoiceId: string }) => {
      await matchPaymentToInvoice(paymentId, invoiceId);
    },
    onSuccess: () => {
      setMatchDialogOpen(false);
      setSelectedPayment(null);
      setSelectedInvoiceId("");
      toast.success("Payment matched to invoice successfully");
      void Promise.all(["unmatched-payments", "unpaid-invoices"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: (err: Error) => {
      toast.error(`Match failed: ${err.message}`);
    },
  });

  // Auto-match mutation
  const autoMatchMutation = useMutation({
    mutationFn: () => autoMatchPayments(profile?.tenant_id ?? undefined),
    onSuccess: (data) => {
      toast.success(`Auto-matched ${data.matched} payment(s)`);
      void Promise.all(["unmatched-payments", "unpaid-invoices"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: (err: Error) => {
      toast.error(`Auto-match failed: ${err.message}`);
    },
  });

  const openMatchDialog = (payment: UnmatchedPayment) => {
    setSelectedPayment(payment);
    setSelectedInvoiceId("");
    setMatchDialogOpen(true);
  };
  const isLoading = paymentsLoading || invoicesLoading;
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const paymentsAvailable = !paymentsError && Array.isArray(unmatchedPayments);
  const invoicesAvailable = !invoicesError && Array.isArray(unpaidInvoices);
  const unmatchedCount = paymentsAvailable ? unmatchedPayments.length : null;
  const unpaidCount = invoicesAvailable ? unpaidInvoices.length : null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Reconciliation"
          description="Match payments to invoices and handle exceptions"
        />
        <Button
          onClick={() => autoMatchMutation.mutate()}
          disabled={autoMatchMutation.isPending || unmatchedCount === null || unmatchedCount === 0}
        >
          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {autoMatchMutation.isPending ? "Matching..." : "Auto-Match"}
        </Button>
      </Box>

      <ReconciliationSummary unmatchedCount={unmatchedCount} unpaidCount={unpaidCount} />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="unmatched" sx={{ gap: 1 }}>
            <WarningIcon sx={{ height: 16, width: 16 }} />
            Unmatched Payments
            {unmatchedCount !== null && unmatchedCount > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{unmatchedCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="unpaid" sx={{ gap: 1 }}>
            <ReceiptIcon sx={{ height: 16, width: 16 }} />
            Unpaid Invoices
            {unpaidCount !== null && unpaidCount > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{unpaidCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Unmatched Payments Tab */}
        <TabsContent value="unmatched">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
                Unmatched Payments
              </CardTitle>
              <CardDescription>Payments that have not been linked to an invoice</CardDescription>
            </CardHeader>
            <CardContent>
              <ReconciliationDatasetState
                error={paymentsError}
                errorMessage="Unable to load unmatched payments. The reconciliation status is unknown."
                onRetry={() => { void refetchPayments(); }}
                retryLabel="Retry unmatched payments"
                empty={paymentsAvailable && unmatchedCount === 0}
                emptyMessage="All payments have been matched to invoices."
              >
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {unmatchedPayments?.map((payment) => (
                    <Box key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>{payment.receipt_number}</Box>
                          <Badge variant="outline">{payment.payment_method}</Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {payment.students
                            ? `${payment.students.first_name} ${payment.students.last_name} (${payment.students.admission_number})`
                            : "Unknown Student"}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {formatDbDate(payment.payment_date, "MMM d, yyyy")}
                          {payment.payment_reference && ` • Ref: ${payment.payment_reference}`}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{formatStoredFeeMoney(payment.amount, payment.currency)}</Box>
                        <Button size="sm" onClick={() => openMatchDialog(payment)}>
                          <LinkIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Match
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              </ReconciliationDatasetState>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Unpaid Invoices Tab */}
        <TabsContent value="unpaid">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ReceiptIcon sx={{ height: 20, width: 20 }} />
                Unpaid Invoices
              </CardTitle>
              <CardDescription>Invoices with outstanding balances</CardDescription>
            </CardHeader>
            <CardContent>
              <ReconciliationDatasetState
                error={invoicesError}
                errorMessage="Unable to load unpaid invoices. The reconciliation status is unknown."
                onRetry={() => { void refetchInvoices(); }}
                retryLabel="Retry unpaid invoices"
                empty={invoicesAvailable && unpaidCount === 0}
                emptyMessage="All invoices have been fully paid."
              >
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {unpaidInvoices?.map((invoice) => (
                    <Box key={invoice.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>{invoice.invoice_number}</Box>
                          <Badge variant={invoice.status === "partial" ? "secondary" : "destructive"}>
                            {invoice.status}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {invoice.students
                            ? `${invoice.students.first_name} ${invoice.students.last_name} (${invoice.students.admission_number})`
                            : "Unknown Student"}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          Due: {formatDbDate(invoice.due_date, "MMM d, yyyy")}
                          {isPastDueDay(invoice.due_date, today) && (
                            <Box component="span" sx={{ color: 'error.main', ml: 1 }}>Overdue</Box>
                          )}
                        </Box>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Paid: {formatStoredFeeMoney(invoice.amount_paid || 0, invoice.currency)} / {formatStoredFeeMoney(invoice.total_amount, invoice.currency)}
                        </Box>
                        <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem', color: 'error.main' }}>
                          {/* INV-TRUTH-002: the raw row's `balance` has no DEFAULT, so `|| 0` printed a settled "KES 0" for an invoice this list calls unpaid. */}
                          Balance: {formatStoredFeeBalance(invoice.total_amount, invoice.amount_paid, invoice.currency)}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              </ReconciliationDatasetState>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Match Payment Dialog */}
      <MatchPaymentDialog
        open={matchDialogOpen}
        onOpenChange={setMatchDialogOpen}
        selectedPayment={selectedPayment}
        selectedInvoiceId={selectedInvoiceId}
        setSelectedInvoiceId={setSelectedInvoiceId}
        studentInvoices={studentInvoices}
        onMatch={() => selectedPayment && matchMutation.mutate({
          paymentId: selectedPayment.id,
          invoiceId: selectedInvoiceId,
        })}
        isPending={matchMutation.isPending}
        matchError={matchMutation.error}
      />
    </Box>
  );
};

export default Reconciliation;
