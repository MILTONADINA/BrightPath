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
import { usePayments, useReconcilePayment } from "@/hooks/useFinance";
import Box from "@mui/material/Box";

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
    } catch (_error) {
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Payments & Receipts</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Record payments and generate receipts
          </Box>
        </div>
        <Button onClick={handleRecordPayment}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Record Payment
        </Button>
      </Box>

      <section aria-labelledby="payment-options-heading">
        <h2 id="payment-options-heading" className="sr-only">Payment Options</h2>
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ReceiptIcon sx={{ height: 20, width: 20 }} />
                Manual Payment
              </CardTitle>
              <CardDescription>Record cash or bank payment</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" sx={{ width: '100%' }} onClick={handleRecordPayment}>
                Record Payment
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SmartphoneIcon sx={{ height: 20, width: 20 }} />
                M-Pesa Reconciliation
              </CardTitle>
              <CardDescription>Match mobile money transactions</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" sx={{ width: '100%' }} onClick={handleReconcileMpesa}>
                Reconcile M-Pesa
              </Button>
            </CardContent>
          </Card>
        </Box>
      </section>

      {/* M-Pesa Reconciliation Dialog */}
      <Dialog open={showReconcileDialog} onOpenChange={setShowReconcileDialog}>
        <DialogContent sx={{ maxWidth: { sm: '900px' }, maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>M-Pesa Reconciliation</DialogTitle>
            <DialogDescription>
              Match M-Pesa transactions with pending payments. Enter M-Pesa receipt numbers to reconcile payments.
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Unmatched Payments */}
            <div>
              <Box component="h3" sx={{ fontWeight: 500, mb: 1.5 }}>Pending M-Pesa Payments ({unmatchedPayments?.length || 0})</Box>
              {isLoadingUnmatched ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : unmatchedPayments && unmatchedPayments.length > 0 ? (
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '8px' }}>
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
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{displayRef}</TableCell>
                            <TableCell>
                              {studentName}
                              <br />
                              <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {admissionNumber}
                              </Box>
                            </TableCell>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{invoiceNumber}</TableCell>
                            <TableCell>KES {(payment.amount || 0).toLocaleString()}</TableCell>
                            <TableCell>
                              <Badge variant={payment.status === "pending" ? "secondary" : "default"}>
                                {payment.status || "N/A"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {transactionRef ? (
                                <Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.875rem', color: 'success.main' }}>{transactionRef}</Box>
                              ) : (
                                <Input
                                  placeholder="Enter receipt #"
                                  value={receiptNumbers[payment.id] || ""}
                                  onChange={(e) =>
                                    setReceiptNumbers((prev) => ({ ...prev, [payment.id]: e.target.value }))
                                  }
                                  sx={{ width: 128 }}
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
                                <Badge variant="outline" sx={{ color: 'success.main' }}>
                                  <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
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
                                      <RefreshIcon sx={{ height: 12, width: 12, mr: 0.5, animation: 'spin 1s linear infinite' }} />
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
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>All M-Pesa payments are reconciled</p>
                </Box>
              )}
            </div>

            {/* Recent Reconciled Payments */}
            {recentPayments && recentPayments.length > 0 && (
              <div>
                <Box component="h3" sx={{ fontWeight: 500, mb: 1.5 }}>Recently Reconciled</Box>
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '8px' }}>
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
                          <TableRow key={payment.id}>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{displayRef}</TableCell>
                            <TableCell>
                              {payment.students?.profiles?.full_name || "N/A"}
                              <br />
                              <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {payment.students?.admission_number || ""}
                              </Box>
                            </TableCell>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{payment.invoices?.invoice_number || "N/A"}</TableCell>
                            <TableCell>KES {(payment.amount || 0).toLocaleString()}</TableCell>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem', color: 'success.main' }}>{mpesaRef}</TableCell>
                            <TableCell sx={{ fontSize: '0.875rem' }}>
                              {payment.payment_date ? new Date(payment.payment_date).toLocaleDateString() : "N/A"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </Box>
              </div>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReconcileDialog(false)}>
              Close
            </Button>
            <Button
              onClick={handleRefresh}
            >
              <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Refresh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PaymentsReceipts;
