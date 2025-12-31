import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ReceiptIcon from "@mui/icons-material/Receipt";
import RefreshIcon from "@mui/icons-material/Refresh";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { usePayments, useReconcilePayment } from "@/hooks/use-finance";

const PaymentsReceipts = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showReconcileDialog, setShowReconcileDialog] = useState(false);
  const [receiptNumbers, setReceiptNumbers] = useState<Record<string, string>>({});
  const [isReconciling, setIsReconciling] = useState(false);

  // Fetch unmatched M-Pesa payments (pending or processing)
  const { data: unmatchedPayments, isLoading: isLoadingUnmatched } = usePayments({
    status: 'pending,processing',
    method: 'mpesa'
  });

  // Fetch recent completed M-Pesa payments for verification
  // Since we don't have limit in backend yet, we slice here.
  const { data: recentPaymentsData } = usePayments({
    status: 'completed',
    method: 'mpesa'
  });
  const recentPayments = recentPaymentsData?.slice(0, 10) || [];

  const reconcileMutation = useReconcilePayment();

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
        paymentId,
        receiptNumber,
      });
      // Clear input after success
      setReceiptNumbers((prev) => {
        const updated = { ...prev };
        delete updated[paymentId];
        return updated;
      });
    } catch (error) {
      // Error handled in mutation
    } finally {
      setIsReconciling(false);
    }
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    toast.success("Refreshed payment data");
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
          <AddIcon className="mr-2 h-4 w-4" />
          Record Payment
        </Button>
      </div>

      <section aria-labelledby="payment-options-heading">
        <h2 id="payment-options-heading" className="sr-only">Payment Options</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ReceiptIcon className="h-5 w-5" />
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
                <SmartphoneIcon className="h-5 w-5" />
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
                      {unmatchedPayments.map((payment) => {
                        // Safely access nested properties
                        const studentName = payment.students?.profiles?.full_name || "N/A";
                        const admissionNumber = payment.students?.admission_number || "";
                        const invoiceNumber = payment.invoices?.invoice_number || "N/A";
                        // Use receipt_number from backend as main reference
                        const displayRef = payment.receipt_number || payment.id.substring(0, 8).toUpperCase();
                        const transactionRef = payment.payment_reference;

                        return (
                          <TableRow key={payment.id}>
                            <TableCell className="font-mono text-sm">{displayRef}</TableCell>
                            <TableCell>
                              {studentName}
                              <br />
                              <span className="text-xs text-muted-foreground">
                                {admissionNumber}
                              </span>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{invoiceNumber}</TableCell>
                            <TableCell>KES {(payment.amount || 0).toLocaleString()}</TableCell>
                            <TableCell>
                              <Badge variant={payment.status === "pending" ? "secondary" : "default"}>
                                {payment.status || "N/A"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {transactionRef ? (
                                <span className="font-mono text-sm text-success">{transactionRef}</span>
                              ) : (
                                <Input
                                  placeholder="Enter receipt #"
                                  value={receiptNumbers[payment.id] || ""}
                                  onChange={(e) =>
                                    setReceiptNumbers((prev) => ({ ...prev, [payment.id]: e.target.value }))
                                  }
                                  className="w-32"
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleManualReconcile(payment.id);
                                    }
                                  }}
                                />
                              )}
                            </TableCell>
                            <TableCell>
                              {transactionRef ? (
                                <Badge variant="outline" className="text-success">
                                  <CheckCircleIcon className="h-3 w-3 mr-1" />
                                  Reconciled
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleManualReconcile(payment.id)}
                                  disabled={
                                    isReconciling ||
                                    reconcileMutation.isPending ||
                                    !receiptNumbers[payment.id]?.trim()
                                  }
                                >
                                  {isReconciling || reconcileMutation.isPending ? (
                                    <>
                                      <RefreshIcon className="h-3 w-3 mr-1 animate-spin" />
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
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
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
                      {recentPayments.map((payment) => {
                        const displayRef = payment.receipt_number || "N/A";
                        const mpesaRef = payment.payment_reference || "N/A";

                        return (
                          <TableRow key={displayRef}>
                            <TableCell className="font-mono text-sm">{displayRef}</TableCell>
                            <TableCell>
                              {payment.students?.profiles?.full_name || "N/A"}
                              <br />
                              <span className="text-xs text-muted-foreground">
                                {payment.students?.admission_number || ""}
                              </span>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{payment.invoices?.invoice_number || "N/A"}</TableCell>
                            <TableCell>KES {(payment.amount || 0).toLocaleString()}</TableCell>
                            <TableCell className="font-mono text-sm text-success">{mpesaRef}</TableCell>
                            <TableCell className="text-sm">
                              {payment.payment_date ? new Date(payment.payment_date).toLocaleDateString() : "N/A"}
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
              onClick={handleRefresh}
            >
              <RefreshIcon className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PaymentsReceipts;
