import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Receipt, Smartphone, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

const PaymentsReceipts = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [showReconcileDialog, setShowReconcileDialog] = useState(false);
  const [receiptNumbers, setReceiptNumbers] = useState<Record<string, string>>({});
  const [isReconciling, setIsReconciling] = useState(false);

  // Fetch unmatched M-Pesa payments (pending payments with M-Pesa method)
  const { data: unmatchedPayments, isLoading: isLoadingUnmatched } = useQuery({
    queryKey: ["unmatched-mpesa-payments", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          amount,
          method,
          status,
          payment_reference,
          transaction_ref,
          created_at,
          invoice_id,
          invoices!inner(
            invoice_number,
            total_amount,
            paid_amount,
            students!inner(
              admission_number,
              profiles!inner(full_name, school_id)
            )
          )
        `)
        .eq("invoices.students.profiles.school_id", profile.school_id)
        .eq("method", "mpesa")
        .in("status", ["pending", "processing"])
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  // Fetch recent completed M-Pesa payments for verification
  const { data: recentPayments } = useQuery({
    queryKey: ["recent-mpesa-payments", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          amount,
          method,
          status,
          payment_reference,
          transaction_ref,
          paid_at,
          invoice_id,
          invoices!inner(
            invoice_number,
            students!inner(
              admission_number,
              profiles!inner(full_name, school_id)
            )
          )
        `)
        .eq("invoices.students.profiles.school_id", profile.school_id)
        .eq("method", "mpesa")
        .eq("status", "completed")
        .order("paid_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  const reconcileMutation = useMutation({
    mutationFn: async ({ receiptNumber, paymentId }: { receiptNumber: string; paymentId: string }) => {
      // Update payment with M-Pesa receipt number and mark as completed
      const { data: payment, error: fetchError } = await supabase
        .from("payments")
        .select("*, invoices(*)")
        .eq("id", paymentId)
        .single();

      if (fetchError || !payment) throw new Error("Payment not found");

      const { error: updateError } = await supabase
        .from("payments")
        .update({
          transaction_ref: receiptNumber,
          status: "completed",
          paid_at: new Date().toISOString(),
        })
        .eq("id", paymentId);

      if (updateError) throw updateError;

      // Update invoice
      const invoice = payment.invoices as { id: string; total_amount: number; paid_amount: number };
      const newPaidAmount = (invoice.paid_amount || 0) + (payment.amount || 0);
      const newStatus = newPaidAmount >= invoice.total_amount ? "paid" : "partial";

      const { error: invoiceError } = await supabase
        .from("invoices")
        .update({
          paid_amount: newPaidAmount,
          status: newStatus,
        })
        .eq("id", invoice.id);

      if (invoiceError) throw invoiceError;

      return { success: true };
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["unmatched-mpesa-payments"] });
      queryClient.invalidateQueries({ queryKey: ["recent-mpesa-payments"] });
      toast.success("Payment reconciled successfully");
      setReceiptNumbers((prev) => {
        const updated = { ...prev };
        delete updated[variables.paymentId];
        return updated;
      });
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to reconcile payment:", error);
      toast.error(`Failed to reconcile: ${error.message}`);
    },
  });

  const handleRecordPayment = () => {
    navigate("/finance/invoices");
    toast.info("Select an invoice to record payment");
  };

  const handleReconcileMpesa = () => {
    setShowReconcileDialog(true);
  };

  const handleManualReconcile = async (paymentId: string) => {
    const receiptNumber = receiptNumbers[paymentId]?.trim();
    if (!receiptNumber) {
      toast.error("Please enter M-Pesa receipt number");
      return;
    }

    setIsReconciling(true);
    try {
      await reconcileMutation.mutateAsync({
        receiptNumber,
        paymentId,
      });
    } catch (error) {
      // Error handled in mutation
    } finally {
      setIsReconciling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Payments & Receipts</h1>
          <p className="text-muted-foreground">
            Record payments and generate receipts
          </p>
        </div>
        <Button onClick={handleRecordPayment}>
          <Plus className="mr-2 h-4 w-4" />
          Record Payment
        </Button>
      </div>

      <section aria-labelledby="payment-options-heading">
        <h2 id="payment-options-heading" className="sr-only">Payment Options</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Manual Payment
              </CardTitle>
            <CardDescription>Record cash or bank payment</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" onClick={handleRecordPayment}>
              Record Payment
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" />
              M-Pesa Reconciliation
            </CardTitle>
            <CardDescription>Match mobile money transactions</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" onClick={handleReconcileMpesa}>
              Reconcile M-Pesa
            </Button>
          </CardContent>
          </Card>
        </div>
      </section>

      {/* M-Pesa Reconciliation Dialog */}
      <Dialog open={showReconcileDialog} onOpenChange={setShowReconcileDialog}>
        <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>M-Pesa Reconciliation</DialogTitle>
            <DialogDescription>
              Match M-Pesa transactions with pending payments. Enter M-Pesa receipt numbers to reconcile payments.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {/* Unmatched Payments */}
            <div>
              <h3 className="font-medium mb-3">Pending M-Pesa Payments ({unmatchedPayments?.length || 0})</h3>
              {isLoadingUnmatched ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : unmatchedPayments && unmatchedPayments.length > 0 ? (
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Payment Ref</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>M-Pesa Receipt</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unmatchedPayments.map((payment: unknown) => {
                        const pay = payment as {
                          id: string;
                          payment_reference?: string;
                          amount?: number;
                          status?: string;
                          transaction_ref?: string;
                          invoices?: {
                            invoice_number?: string;
                            students?: {
                              admission_number?: string;
                              profiles?: { full_name?: string };
                            };
                          };
                        };
                        return (
                          <TableRow key={pay.id}>
                            <TableCell className="font-mono text-sm">{pay.payment_reference || "N/A"}</TableCell>
                            <TableCell>
                              {pay.invoices?.students?.profiles?.full_name || "N/A"}
                              <br />
                              <span className="text-xs text-muted-foreground">
                                {pay.invoices?.students?.admission_number || ""}
                              </span>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{pay.invoices?.invoice_number || "N/A"}</TableCell>
                            <TableCell>KES {(pay.amount || 0).toLocaleString()}</TableCell>
                            <TableCell>
                              <Badge variant={pay.status === "pending" ? "secondary" : "default"}>
                                {pay.status || "N/A"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {pay.transaction_ref ? (
                                <span className="font-mono text-sm text-success">{pay.transaction_ref}</span>
                              ) : (
                                <Input
                                  placeholder="Enter receipt #"
                                  value={receiptNumbers[pay.id] || ""}
                                  onChange={(e) =>
                                    setReceiptNumbers((prev) => ({ ...prev, [pay.id]: e.target.value }))
                                  }
                                  className="w-32"
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleManualReconcile(pay.id);
                                    }
                                  }}
                                />
                              )}
                            </TableCell>
                            <TableCell>
                              {pay.transaction_ref ? (
                                <Badge variant="outline" className="text-success">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Reconciled
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleManualReconcile(pay.id)}
                                  disabled={
                                    isReconciling ||
                                    reconcileMutation.isPending ||
                                    !receiptNumbers[pay.id]?.trim()
                                  }
                                >
                                  {isReconciling || reconcileMutation.isPending ? (
                                    <>
                                      <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                                      Reconciling...
                                    </>
                                  ) : (
                                    "Reconcile"
                                  )}
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>All M-Pesa payments are reconciled</p>
                </div>
              )}
            </div>

            {/* Recent Reconciled Payments */}
            {recentPayments && recentPayments.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Recently Reconciled</h3>
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Payment Ref</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>M-Pesa Receipt</TableHead>
                        <TableHead>Paid At</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentPayments.slice(0, 10).map((payment: unknown) => {
                        const pay = payment as {
                          payment_reference?: string;
                          amount?: number;
                          transaction_ref?: string;
                          paid_at?: string;
                          invoices?: {
                            invoice_number?: string;
                            students?: {
                              admission_number?: string;
                              profiles?: { full_name?: string };
                            };
                          };
                        };
                        return (
                          <TableRow key={pay.payment_reference}>
                            <TableCell className="font-mono text-sm">{pay.payment_reference || "N/A"}</TableCell>
                            <TableCell>
                              {pay.invoices?.students?.profiles?.full_name || "N/A"}
                              <br />
                              <span className="text-xs text-muted-foreground">
                                {pay.invoices?.students?.admission_number || ""}
                              </span>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{pay.invoices?.invoice_number || "N/A"}</TableCell>
                            <TableCell>KES {(pay.amount || 0).toLocaleString()}</TableCell>
                            <TableCell className="font-mono text-sm text-success">{pay.transaction_ref || "N/A"}</TableCell>
                            <TableCell className="text-sm">
                              {pay.paid_at ? new Date(pay.paid_at).toLocaleDateString() : "N/A"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReconcileDialog(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ["unmatched-mpesa-payments"] });
                queryClient.invalidateQueries({ queryKey: ["recent-mpesa-payments"] });
                toast.success("Refreshed payment data");
              }}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PaymentsReceipts;
