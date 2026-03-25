/**
 * Finance Reconciliation Page
 * Match payments to invoices and handle exceptions
 * 
 * Features:
 * - View unmatched payments (invoice_id is null)
 * - View unpaid invoices with outstanding balances  
 * - Match payments to invoices manually
 * - Auto-match based on amount and student
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LinkIcon from "@mui/icons-material/Link";
import ReceiptIcon from "@mui/icons-material/Receipt";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type { UnmatchedPayment, UnpaidInvoice } from "@/lib/api/finance";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";
import Box from "@mui/material/Box";

const Reconciliation = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("unmatched");
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<UnmatchedPayment | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");

  // Fetch unmatched payments (invoice_id is null)
  const { data: unmatchedPayments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["unmatched-payments", profile?.tenant_id],
    queryFn: () => fetchUnmatchedPayments(profile?.tenant_id),
    enabled: !!profile?.tenant_id,
  });

  // Fetch unpaid invoices (balance > 0)
  const { data: unpaidInvoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["unpaid-invoices", profile?.tenant_id],
    queryFn: () => fetchUnpaidInvoices(profile?.tenant_id),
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
      queryClient.invalidateQueries({ queryKey: ["unmatched-payments"] });
      queryClient.invalidateQueries({ queryKey: ["unpaid-invoices"] });
      setMatchDialogOpen(false);
      setSelectedPayment(null);
      setSelectedInvoiceId("");
      toast.success("Payment matched to invoice successfully");
    },
    onError: (err: Error) => {
      toast.error(`Match failed: ${err.message}`);
    },
  });

  // Auto-match mutation
  const autoMatchMutation = useMutation({
    mutationFn: () => autoMatchPayments(profile?.tenant_id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["unmatched-payments"] });
      queryClient.invalidateQueries({ queryKey: ["unpaid-invoices"] });
      toast.success(`Auto-matched ${data.matched} payment(s)`);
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

  const unmatchedCount = unmatchedPayments?.length || 0;
  const unpaidCount = unpaidInvoices?.length || 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Reconciliation"
          description="Match transactions to invoices and handle exceptions"
        />
        <Button
          onClick={() => autoMatchMutation.mutate()}
          disabled={autoMatchMutation.isPending || unmatchedCount === 0}
        >
          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {autoMatchMutation.isPending ? "Matching..." : "Auto-Match"}
        </Button>
      </Box>

      {/* Summary Card */}
      <Card>
        <CardContent sx={{ py: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{unmatchedCount} Unmatched Payments</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Require matching to invoices</Box>
              </div>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ReceiptIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{unpaidCount} Unpaid Invoices</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Outstanding balances</Box>
              </div>
            </Box>
            {unmatchedCount === 0 && unpaidCount === 0 && (
              <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                All Reconciled
              </Badge>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="unmatched" sx={{ gap: 1 }}>
            <WarningIcon sx={{ height: 16, width: 16 }} />
            Unmatched Payments
            {unmatchedCount > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{unmatchedCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="unpaid" sx={{ gap: 1 }}>
            <ReceiptIcon sx={{ height: 16, width: 16 }} />
            Unpaid Invoices
            {unpaidCount > 0 && (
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
              <CardDescription>
                Payments that have not been linked to an invoice
              </CardDescription>
            </CardHeader>
            <CardContent>
              {unmatchedCount === 0 ? (
                <Alert>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <AlertDescription>
                    All payments have been matched to invoices.
                  </AlertDescription>
                </Alert>
              ) : (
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
                          {format(new Date(payment.payment_date), "MMM d, yyyy")}
                          {payment.payment_reference && ` • Ref: ${payment.payment_reference}`}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{formatCurrency(payment.amount)}</Box>
                        <Button size="sm" onClick={() => openMatchDialog(payment)}>
                          <LinkIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Match
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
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
              <CardDescription>
                Invoices with outstanding balances
              </CardDescription>
            </CardHeader>
            <CardContent>
              {unpaidCount === 0 ? (
                <Alert>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <AlertDescription>
                    All invoices have been fully paid.
                  </AlertDescription>
                </Alert>
              ) : (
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
                          Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                          {new Date(invoice.due_date) < new Date() && (
                            <Box component="span" sx={{ color: 'error.main', ml: 1 }}>Overdue</Box>
                          )}
                        </Box>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Paid: {formatCurrency(invoice.amount_paid || 0)} / {formatCurrency(invoice.total_amount)}
                        </Box>
                        <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem', color: 'error.main' }}>
                          Balance: {formatCurrency(invoice.balance || 0)}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Match Payment Dialog */}
      <Dialog open={matchDialogOpen} onOpenChange={setMatchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Match Payment to Invoice</DialogTitle>
            <DialogDescription>
              Select an invoice to match with payment {selectedPayment?.receipt_number}
            </DialogDescription>
          </DialogHeader>

          {selectedPayment && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>Payment: {selectedPayment.receipt_number}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {selectedPayment.students?.first_name} {selectedPayment.students?.last_name}
                    </Box>
                  </div>
                  <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{formatCurrency(selectedPayment.amount)}</Box>
                </Box>
              </Box>

              <ArrowForwardIcon sx={{ mx: 'auto', height: 24, width: 24, color: 'text.secondary' }} />

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Invoice</label>
                <Select value={selectedInvoiceId} onValueChange={setSelectedInvoiceId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an invoice to match" />
                  </SelectTrigger>
                  <SelectContent>
                    {studentInvoices?.map((invoice) => (
                      <SelectItem key={invoice.id} value={invoice.id}>
                        {invoice.invoice_number} - Balance: {formatCurrency(invoice.balance || 0)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(!studentInvoices || studentInvoices.length === 0) && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    No unpaid invoices found for this student
                  </Box>
                )}
              </Box>
            </Box>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setMatchDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => selectedPayment && matchMutation.mutate({
                paymentId: selectedPayment.id,
                invoiceId: selectedInvoiceId,
              })}
              disabled={!selectedInvoiceId || matchMutation.isPending}
            >
              {matchMutation.isPending ? "Matching..." : "Confirm Match"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default Reconciliation;
