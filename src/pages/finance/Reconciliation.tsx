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
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";

interface UnmatchedPayment {
  id: string;
  receipt_number: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  payment_reference: string | null;
  status: string;
  student_id: string;
  students?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
}

interface UnpaidInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number | null;
  balance: number | null;
  due_date: string;
  status: string;
  student_id: string;
  students?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
}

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
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          receipt_number,
          amount,
          payment_date,
          payment_method,
          payment_reference,
          status,
          student_id,
          students(first_name, last_name, admission_number)
        `)
        .eq("tenant_id", profile.tenant_id)
        .is("invoice_id", null)
        .eq("status", "completed")
        .order("payment_date", { ascending: false });

      if (error) throw error;
      return (data || []) as UnmatchedPayment[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch unpaid invoices (balance > 0)
  const { data: unpaidInvoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["unpaid-invoices", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          amount_paid,
          balance,
          due_date,
          status,
          student_id,
          students(first_name, last_name, admission_number)
        `)
        .eq("tenant_id", profile.tenant_id)
        .neq("status", "paid")
        .gt("balance", 0)
        .order("due_date", { ascending: true });

      if (error) throw error;
      return (data || []) as UnpaidInvoice[];
    },
    enabled: !!profile?.tenant_id,
  });

  // For matching: get invoices for the selected payment's student
  const { data: studentInvoices } = useQuery({
    queryKey: ["student-invoices-for-match", selectedPayment?.student_id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !selectedPayment?.student_id) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select("id, invoice_number, total_amount, balance, due_date")
        .eq("tenant_id", profile.tenant_id)
        .eq("student_id", selectedPayment.student_id)
        .neq("status", "paid")
        .gt("balance", 0)
        .order("due_date", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id && !!selectedPayment?.student_id,
  });

  // Match payment to invoice mutation
  const matchMutation = useMutation({
    mutationFn: async ({ paymentId, invoiceId }: { paymentId: string; invoiceId: string }) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");

      // Get payment amount
      const payment = unmatchedPayments?.find(p => p.id === paymentId);
      if (!payment) throw new Error("Payment not found");

      // Get invoice
      const invoice = studentInvoices?.find(i => i.id === invoiceId);
      if (!invoice) throw new Error("Invoice not found");

      // Update payment with invoice_id
      const { error: paymentError } = await supabase
        .from("payments")
        .update({ invoice_id: invoiceId })
        .eq("id", paymentId)
        .eq("tenant_id", profile.tenant_id);

      if (paymentError) throw paymentError;

      // Update invoice balance
      const newAmountPaid = (invoice.amount_paid || 0) + payment.amount;
      const newBalance = invoice.total_amount - newAmountPaid;
      const newStatus = newBalance <= 0 ? "paid" : "partial";

      const { error: invoiceError } = await supabase
        .from("invoices")
        .update({
          amount_paid: newAmountPaid,
          balance: Math.max(0, newBalance),
          status: newStatus,
        })
        .eq("id", invoiceId)
        .eq("tenant_id", profile.tenant_id);

      if (invoiceError) throw invoiceError;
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
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      if (!unmatchedPayments || !unpaidInvoices) return { matched: 0 };

      let matchedCount = 0;

      for (const payment of unmatchedPayments) {
        // Find matching invoice for same student with exact or higher balance
        const matchingInvoice = unpaidInvoices.find(
          i => i.student_id === payment.student_id &&
            (i.balance || 0) >= payment.amount
        );

        if (matchingInvoice) {
          // Update payment
          const { error: paymentError } = await supabase
            .from("payments")
            .update({ invoice_id: matchingInvoice.id })
            .eq("id", payment.id)
            .eq("tenant_id", profile.tenant_id);

          if (paymentError) continue;

          // Update invoice
          const newAmountPaid = (matchingInvoice.amount_paid || 0) + payment.amount;
          const newBalance = matchingInvoice.total_amount - newAmountPaid;
          const newStatus = newBalance <= 0 ? "paid" : "partial";

          await supabase
            .from("invoices")
            .update({
              amount_paid: newAmountPaid,
              balance: Math.max(0, newBalance),
              status: newStatus,
            })
            .eq("id", matchingInvoice.id)
            .eq("tenant_id", profile.tenant_id);

          matchedCount++;
        }
      }

      return { matched: matchedCount };
    },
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
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  const unmatchedCount = unmatchedPayments?.length || 0;
  const unpaidCount = unpaidInvoices?.length || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Reconciliation"
          description="Match transactions to invoices and handle exceptions"
        />
        <Button
          onClick={() => autoMatchMutation.mutate()}
          disabled={autoMatchMutation.isPending || unmatchedCount === 0}
        >
          <CheckCircleIcon className="mr-2 h-4 w-4" />
          {autoMatchMutation.isPending ? "Matching..." : "Auto-Match"}
        </Button>
      </div>

      {/* Summary Card */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <WarningIcon className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm font-medium">{unmatchedCount} Unmatched Payments</p>
                <p className="text-xs text-muted-foreground">Require matching to invoices</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ReceiptIcon className="h-5 w-5 text-destructive" />
              <div>
                <p className="text-sm font-medium">{unpaidCount} Unpaid Invoices</p>
                <p className="text-xs text-muted-foreground">Outstanding balances</p>
              </div>
            </div>
            {unmatchedCount === 0 && unpaidCount === 0 && (
              <Badge variant="default" className="bg-green-500">
                <CheckCircleIcon className="h-3 w-3 mr-1" />
                All Reconciled
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="unmatched" className="gap-2">
            <WarningIcon className="h-4 w-4" />
            Unmatched Payments
            {unmatchedCount > 0 && (
              <Badge variant="secondary" className="ml-1">{unmatchedCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="unpaid" className="gap-2">
            <ReceiptIcon className="h-4 w-4" />
            Unpaid Invoices
            {unpaidCount > 0 && (
              <Badge variant="secondary" className="ml-1">{unpaidCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Unmatched Payments Tab */}
        <TabsContent value="unmatched">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AttachMoneyIcon className="h-5 w-5" />
                Unmatched Payments
              </CardTitle>
              <CardDescription>
                Payments that have not been linked to an invoice
              </CardDescription>
            </CardHeader>
            <CardContent>
              {unmatchedCount === 0 ? (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4 text-green-600" />
                  <AlertDescription>
                    All payments have been matched to invoices.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {unmatchedPayments?.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{payment.receipt_number}</p>
                          <Badge variant="outline">{payment.payment_method}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {payment.students
                            ? `${payment.students.first_name} ${payment.students.last_name} (${payment.students.admission_number})`
                            : "Unknown Student"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(payment.payment_date), "MMM d, yyyy")}
                          {payment.payment_reference && ` • Ref: ${payment.payment_reference}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="font-semibold text-lg">{formatCurrency(payment.amount)}</p>
                        <Button size="sm" onClick={() => openMatchDialog(payment)}>
                          <LinkIcon className="mr-2 h-4 w-4" />
                          Match
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Unpaid Invoices Tab */}
        <TabsContent value="unpaid">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ReceiptIcon className="h-5 w-5" />
                Unpaid Invoices
              </CardTitle>
              <CardDescription>
                Invoices with outstanding balances
              </CardDescription>
            </CardHeader>
            <CardContent>
              {unpaidCount === 0 ? (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4 text-green-600" />
                  <AlertDescription>
                    All invoices have been fully paid.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {unpaidInvoices?.map((invoice) => (
                    <div key={invoice.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{invoice.invoice_number}</p>
                          <Badge variant={invoice.status === "partial" ? "secondary" : "destructive"}>
                            {invoice.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {invoice.students
                            ? `${invoice.students.first_name} ${invoice.students.last_name} (${invoice.students.admission_number})`
                            : "Unknown Student"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                          {new Date(invoice.due_date) < new Date() && (
                            <span className="text-destructive ml-2">Overdue</span>
                          )}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">
                          Paid: {formatCurrency(invoice.amount_paid || 0)} / {formatCurrency(invoice.total_amount)}
                        </p>
                        <p className="font-semibold text-lg text-destructive">
                          Balance: {formatCurrency(invoice.balance || 0)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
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
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium">Payment: {selectedPayment.receipt_number}</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedPayment.students?.first_name} {selectedPayment.students?.last_name}
                    </p>
                  </div>
                  <p className="font-semibold text-lg">{formatCurrency(selectedPayment.amount)}</p>
                </div>
              </div>

              <ArrowForwardIcon className="mx-auto h-6 w-6 text-muted-foreground" />

              <div className="space-y-2">
                <label className="text-sm font-medium">Select Invoice</label>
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
                  <p className="text-sm text-muted-foreground">
                    No unpaid invoices found for this student
                  </p>
                )}
              </div>
            </div>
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
    </div>
  );
};

export default Reconciliation;
